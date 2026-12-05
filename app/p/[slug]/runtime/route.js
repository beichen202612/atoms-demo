import {transaction} from '../../../../lib/db.mjs';
import {startProjectSandbox} from '../../../../lib/project-sandbox.mjs';

export const maxDuration=120;

export async function POST(req,{params}){
  const {slug}=await params;
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(slug)){
    return Response.json({error:'作品不存在'},{status:404});
  }
  const reservation=await transaction(async q=>{
    await q('select pg_advisory_xact_lock(781033)');
    const [publication]=await q(`select revision,project_files,runtime_url,runtime_started_at,
      runtime_started_at > now()-interval '9 minutes' as reusable,
      runtime_started_at > now()-interval '2 minutes' as starting
      from atoms_publications where slug=$1 for update`,[slug]);
    if(!publication?.project_files)return {status:404,error:'作品不存在'};
    if(publication.runtime_url&&publication.reusable)return {url:publication.runtime_url,startedAt:publication.runtime_started_at};
    if(!publication.runtime_url&&publication.starting)return {pending:true};
    const [usage]=await q("select count(*) as total from atoms_publications where runtime_started_at > now()-interval '10 minutes'");
    if(Number(usage.total)>=4&&!publication.reusable)return {status:429,error:'公开预览暂时已满，请稍后再试。'};
    await q('update atoms_publications set runtime_started_at=now(),runtime_url=null where slug=$1',[slug]);
    return {revision:publication.revision,files:publication.project_files};
  });
  if(!reservation.files)return Response.json(reservation,{status:reservation.status||200});

  let runtime;
  try{
    runtime=await startProjectSandbox(reservation.files);
    const updated=await transaction(q=>q('update atoms_publications set runtime_url=$1,runtime_started_at=$4 where slug=$2 and revision=$3 returning slug',[runtime.url,slug,reservation.revision,runtime.startedAt]));
    if(!updated.length)throw Error('作品版本已更新');
    return Response.json({url:runtime.url,startedAt:runtime.startedAt});
  }catch(error){
    await runtime?.sandbox.stop().catch(()=>{});
    await transaction(q=>q('update atoms_publications set runtime_started_at=null where slug=$1 and revision=$2 and runtime_url is null',[slug,reservation.revision]));
    console.error('Public sandbox startup failed',error.name);
    return Response.json({error:'公开预览暂时无法启动，请稍后重试。'},{status:503});
  }
}
