import {randomBytes,createHash} from 'node:crypto';
import {NextResponse} from 'next/server';
import {workspace,Problem} from '../../../lib/store.mjs';
import {startProjectSandbox} from '../../../lib/project-sandbox.mjs';
import {generate,generateReactProject} from '../../../lib/generate.mjs';
export const runtime='nodejs';
export const maxDuration=180;
export async function POST(req){
  const response=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(req.headers.get('origin') && (URL.canParse(req.headers.get('origin')) ? new URL(req.headers.get('origin')).host : null)!==req.headers.get('host')) return response({error:'来源无效'},403);
  try {
    if(!req.headers.get('content-type')?.startsWith('application/json')) throw new Problem('需要 JSON',415);
    const body=await req.text();
    if(Buffer.byteLength(body)>150000) throw new Problem('请求过大',413);
    const a=JSON.parse(body);
    let token=req.cookies.get('atoms_session')?.value;
    const fresh=!/^[a-f0-9]{64}$/.test(token||'');
    if(fresh) token=randomBytes(32).toString('hex');
    const owner=createHash('sha256').update(token).digest('hex');
    let result;
    if(a.action==='generate'){
      const candidate=await workspace(owner,{...a,action:'begin'});
      try{
        const output={project:a.project,version:candidate.id,action:'output'};
        if(candidate.files || a.react===true){
          output.files=await generateReactProject({prompt:a.prompt,files:candidate.files});
          const runtime=await startProjectSandbox(output.files);
          try { await workspace(owner,{...output,url:runtime.url,startedAt:runtime.startedAt}); }
          catch(error){await runtime.sandbox.stop().catch(()=>{});throw error}
        }else{
          output.html=await generate({...candidate,prompt:a.prompt});
          await workspace(owner,output);
        }
      } catch(err){
        await workspace(owner,{project:a.project,version:candidate.id,action:'fail',error:err.message});
        throw new Problem(err.message,422);
      }
      result={version:candidate.id};
    } else if(a.action==='start-runtime') {
      const {files}=await workspace(owner,{...a,action:'runtime'});
      const runtime=await startProjectSandbox(files);
      try { result=await workspace(owner,{...a,action:'runtime-ready',url:runtime.url,startedAt:runtime.startedAt}); }
      catch(error){await runtime.sandbox.stop().catch(()=>{});throw error}
    } else {
      if(!['list','create','state','get','set','adopt','discard','fail','publish','history','restore','export'].includes(a.action)) throw new Problem('未知操作',400);
      result=await workspace(owner,a);
    }
    const res=response({result,mode:process.env.MODELSCOPE_API_KEY?'AI 生成':'离线待办示例'});
    if(fresh) res.cookies.set('atoms_session',token,{httpOnly:true,sameSite:'strict',secure:new URL(req.url).protocol==='https:',path:'/',maxAge:2592000});
    return res;
  }catch(err){
    if(!err.status) console.error('workspace request failed',err.name,err.code);
    return response({error:err instanceof Problem?err.message:'请求失败，请重试或检查数据库配置。'},err.status||500);
  }
}
