import {randomUUID} from 'node:crypto';
import {transaction} from './db.mjs';
export class Problem extends Error {
  constructor(message,status=409) {super(message); this.status=status}
}
function requireState(condition,message,status) {
  if (!condition) throw new Problem(message,status);
}
export async function workspace(owner, a) {
  return transaction(async q => {
    const one = async (s,args) => (await q(s,args))[0];
    if (a.action === 'list') return q('select id,title from projects where owner=$1 order by created_at desc limit 50',[owner]);
    if (a.action === 'create') {
      const id=randomUUID();
      await q('insert into projects(id,owner,title) values($1,$2,$3)',[id,owner,String(a.prompt||'新项目').slice(0,60)]);
      return {id};
    }
    const p=await one('select * from projects where id=$1 and owner=$2 for update',[a.project,owner]);
    requireState(p,'项目不存在',404);
    const note=(v,role,msg)=>q('insert into messages(project_id,version_id,role,content) values($1,$2,$3,$4)',[p.id,v,role,msg]);
    if(p.candidate_id) {
      const expired=await q("update versions set status='failed' where id=$1 and status='generating' and created_at < now()-interval '2 minutes' returning id",[p.candidate_id]);
      if(expired.length){
        await note(p.candidate_id,'system','生成超时，可以重新尝试。');
        await q('update projects set candidate_id=null where id=$1',[p.id]);
        p.candidate_id=null;
      }
    }
    if(a.action==='publish'){
      requireState(p.current_id && p.current_id===a.version && !p.candidate_id,'请先采用或放弃候选版本，再发布当前版本');
      return one(`insert into atoms_publications(project_id,slug,revision,html,seed)
        select $1,$2,$3,v.html,coalesce((select jsonb_object_agg(key,value)
        from version_data where version_id=v.id),'{}'::jsonb)
        from versions v where v.id=$4
        on conflict(project_id) do update set revision=excluded.revision,html=excluded.html,seed=excluded.seed
        returning slug`,[p.id,randomUUID(),randomUUID(),p.current_id]);
    }
    if(a.action==='state'){
      const versions=await q('select id,html,status from versions where project_id=$1 and (id=$2 or id=$3)',[p.id,p.current_id,p.candidate_id]);
      const publication=await one('select slug from atoms_publications where project_id=$1',[p.id]);
      return {slug:publication?.slug,id:p.id,title:p.title,current:p.current_id,candidate:p.candidate_id,versions,messages:await q('select role,content,version_id from messages where project_id=$1 order by id',[p.id])};
    }
    if(a.action==='begin'){
      requireState(!p.candidate_id && p.current_id===a.base,'版本已变化，请刷新');
      requireState(typeof a.prompt==='string' && a.prompt.trim() && a.prompt.length<=2400,'需求应为 1–2400 字',400);
      // Serialize quota reservations across server instances.
      await q('select pg_advisory_xact_lock(781031)');
      const usage=await one("select count(*) as total,count(*) filter(where p.owner=$1) as personal from versions v join projects p on p.id=v.project_id where v.created_at > now()-interval '1 day'",[owner]);
      requireState(+usage.total<Number(process.env.DAILY_LIMIT||300) && +usage.personal<Number(process.env.SESSION_LIMIT||30),'今日生成额度已用完',429);
      const id=randomUUID();
      await q("insert into versions(id,project_id,base_id,status) values($1,$2,$3,'generating')",[id,p.id,p.current_id]);
      await q('insert into version_data select $1,key,value from version_data where version_id=$2',[id,p.current_id]);
      await q('update projects set candidate_id=$1 where id=$2',[id,p.id]);
      await note(id,'user',a.prompt);
      const previous=await one('select html from versions where id=$1',[p.current_id]);
      const failed=a.repair ? await one("select html from versions where id=$1 and project_id=$2 and status='failed'",[a.repair,p.id]):null;
      const rows=await q('select key,value from version_data where version_id=$1',[id]);
      return {id,html:failed?.html||previous?.html,schema:Object.fromEntries(rows.map(r=>[r.key,shape(r.value)]))};
    }
    const v=await one('select * from versions where project_id=$1 and id=$2',[p.id,a.version]);
    requireState(v,'版本不存在',404);
    const active=p.candidate_id===v.id;
    if(a.action==='get'||a.action==='set'){
      requireState(active||p.current_id===v.id,'预览已过期');
      requireState(typeof a.key==='string' && a.key.length>0 && a.key.length<=80,'数据键无效',400);
      if(a.action==='get') return {value:(await one('select value from version_data where version_id=$1 and key=$2',[v.id,a.key]))?.value??null};
      requireState(active?v.status==='preview':!p.candidate_id,'当前版本暂停写入');
      const value=JSON.stringify(a.value);
      requireState(value && Buffer.byteLength(value)<=32768,'单项数据超过限制',400);
      const count=await one('select count(*) as n from version_data where version_id=$1 and key<>$2',[v.id,a.key]);
      requireState(+count.n<32,'数据键已达上限',400);
      await q('insert into version_data values($1,$2,$3::text::jsonb) on conflict(version_id,key) do update set value=excluded.value',[v.id,a.key,value]);
      return {saved:true};
    }
    const states={output:'preview',adopt:'adopted',discard:'discarded',fail:'failed'};
    const status=states[a.action];
    requireState(status,'未知操作',400);
    if(v.status===status) return {status};
    requireState(active && p.current_id===v.base_id,'候选版本已结束');
    if(a.action==='output'){
      requireState(v.status==='generating','生成结果已过期');
      await q('update versions set html=$1,status=$2 where id=$3',[a.html,status,v.id]);
    } else {
      if(a.action==='adopt') requireState(v.status==='preview','候选尚未就绪');
      await q('update versions set status=$1 where id=$2',[status,v.id]);
      await q('update projects set candidate_id=null,current_id=$1 where id=$2',[a.action==='adopt'?v.id:p.current_id,p.id]);
      await note(v.id,'system',({adopt:'已采用，应用和数据已保存。',discard:'已放弃本次试用。',fail:String(a.error||'生成失败').slice(0,500)})[a.action]);
    }
    return {status};
  });
}
function shape(value,depth=0) {
  if(depth>4||value===null) return value===null?'null':'nested';
  if(Array.isArray(value)) return value.length?[shape(value[0],depth+1)]:[];
  if(typeof value==='object') return Object.fromEntries(Object.entries(value).slice(0,24).map(([k,v])=>[k,shape(v,depth+1)]));
  return typeof value;
}
