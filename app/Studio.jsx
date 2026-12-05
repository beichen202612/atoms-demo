'use client';
import {useEffect,useRef,useState} from 'react';
import Preview from './Preview';
import ReactPreview from './ReactPreview';
import usePreviewRenewal from './usePreviewRenewal';
import {withReactStorage} from '../lib/react-storage.mjs';
import {strToU8,zipSync} from 'fflate';
import {projectManifest} from '../lib/project-manifest.mjs';
import {api} from '../lib/client';
export default function Studio({id,live}){
  const [state,set]=useState(null),[prompt,edit]=useState(''),[err,report]=useState(''),[busy,work]=useState(false),[health,setHealth]=useState({}),[repair,setRepair]=useState(null);
  const initial=useRef(false),lock=useRef(false),latest=useRef(0),applied=useRef(0);
  async function load(){
    const seq=++latest.current;
    const s=await api('state',{project:id});
    if(seq>applied.current){applied.current=seq;set(s)}
    return s;
  }
  async function generate(text,base,previous,react=false){
    if(lock.current||!text.trim())return;
    lock.current=true;work(true);report('');
    try{await api('generate',{project:id,prompt:text,base,repair:previous,react});edit('');setRepair(null)}
    catch(e){report(e.message)}
    finally{try{await load()}catch(e){report(e.message)}lock.current=false;work(false)}
  }
  useEffect(()=>{
    if(initial.current)return;initial.current=true;
    load().then(s=>{
      const text=sessionStorage.getItem('prompt:'+id);
      if(text&&!s.current&&!s.candidate){sessionStorage.removeItem('prompt:'+id);edit(text);generate(text,null,undefined,sessionStorage.getItem('react:'+id)==='1')}
    }).catch(e=>report(e.message));
  },[id]);
  const candidate=state?.versions.find(v=>v.id===state.candidate);
  const current=state?.versions.find(v=>v.id===state.current);
  const preview=candidate?.html||candidate?.react?candidate:current;
  useEffect(()=>{
    if(!busy&&candidate?.status!=='generating')return;
    let active=true;
    let timer;
    async function poll(){
      try{await load()}catch(e){if(active)report(e.message)}
      if(active)timer=setTimeout(poll,1500);
    }
    timer=setTimeout(poll,1500);
    return ()=>{active=false;clearTimeout(timer)};
  },[busy,candidate?.status]);
  async function restartPreview(){
    if(lock.current||health.pending||!preview?.react)return;
    lock.current=true;work(true);report('');
    try{await api('start-runtime',{project:id,version:preview.id});await load()}
    catch(e){report(e.message)}
    finally{lock.current=false;work(false)}
  }
  const previewExpired=usePreviewRenewal(preview?.preview_url,preview?.runtime_started_at,restartPreview,busy);
  async function decide(action,message,force=false){
    if(!candidate||(!force&&lock.current))return;
    if(action==='adopt'&&(health.pending||(!candidate.react&&health.failed)))return;
    lock.current=true;work(true);
    try{await api(action,{project:id,version:candidate.id,error:message});await load();report(message||'')}
    catch(e){report(e.message)}
    finally{lock.current=false;work(false)}
  }
  useEffect(()=>{
    if(!busy&&!state?.current&&candidate&&(candidate.react?candidate.status==='preview':candidate.html&&health.version===candidate.id&&health.ready&&!health.pending&&!health.failed))decide('adopt');
  },[busy,state?.current,candidate?.id,health]);
  function runtimeError(message){
    report(message);
    if(candidate?.html){
      const original=state.messages.find(m=>m.role==='user'&&m.version_id===candidate.id)?.content||'修复应用';
      setRepair({id:candidate.id,text:(original+'\n修复运行错误：'+message).slice(0,2400)});
      if(!state.current)decide('fail',message,true);
    }
  }
  const [copied,setCopied]=useState(false);
  async function publish(){
    if(lock.current)return;
    lock.current=true;work(true);report('');setCopied(false);
    try{await api('publish',{project:id,version:current.id});await load()}
    catch(e){report(e.message)}
    finally{lock.current=false;work(false)}
  }
  async function copyLink(){
    try{await navigator.clipboard.writeText(location.origin+'/p/'+state.slug);setCopied(true)}
    catch{report('请通过「打开作品」复制链接。')}
  }
  const [history,setHistory]=useState(null);
  const [selected,selectVersion]=useState('');
  async function versionAction(action){
    if(lock.current || health.pending)return;
    lock.current=true;work(true);report('');
    try{
      if(action==='history'){
        const items=await api('history',{project:id});
        setHistory(items);selectVersion(current.id);
      }else if(action==='restore'){
        if(!window.confirm('恢复所选历史版本的代码和数据？当前版本会继续保留在历史中。'))return;
        await api('restore',{project:id,version:selected,base:current.id});
        setHistory(null);await load();
      }else{
        const {html,files}=await api('export',{project:id,version:(history&&selected)||current.id});
        const entries=files&&{...withReactStorage(files),'package.json':JSON.stringify(projectManifest,null,2),'README.md':'Install Node.js 24, then run npm install, npm run build and npm start. Open http://localhost:3000.'};
        const content=entries?zipSync(Object.fromEntries(Object.entries(entries).map(([path,source])=>[path,strToU8(source)]))):html;
        const url=URL.createObjectURL(new Blob([content],{type:files?'application/zip':'text/html;charset=utf-8'}));
        const anchor=document.createElement('a');
        anchor.href=url;anchor.download='atoms-' + ((history&&selected)||current.id) + (files?'.zip':'.html');anchor.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      }
    }catch(e){report(e.message)}
    finally{lock.current=false;work(false)}
  }
  async function retry(){
    if(candidate){await decide('fail',err); }
    edit(repair.text);await generate(repair.text,state.current,repair.id);
  }
  return <main className="studio"><aside><small>{live?'AI 生成':'离线待办示例'}</small><h2>{state?.title||'项目工作台'}</h2><div className="history">{state?.messages.map((m,i)=><article key={i} className={m.role}><strong>{m.role==='user'?'你':'Studio'}</strong><p>{m.content}</p></article>)}</div>
  <form onSubmit={e=>{e.preventDefault();generate(prompt,state.current,undefined,sessionStorage.getItem('react:'+id)==='1')}}><textarea aria-label="修改要求" placeholder={current?'描述下一处修改…':'描述应用需求…'} value={prompt} maxLength={2400} onChange={e=>edit(e.target.value)}/><button disabled={!state||busy||!!candidate||!prompt.trim()||health.pending>0}>{current?'生成候选版':'生成应用'} ↗</button></form>
  {current&&!candidate&&!live&&<button className="quiet" onClick={()=>edit('给任务增加优先级，高优先级排在前面')}>试试添加优先级</button>}</aside>
  <section className="canvas"><div className="bar"><strong>应用预览</strong><small>{candidate?.status==='generating'||(busy&&!candidate)?'处理中':candidate?'候选试用':current?'当前版本':'等待生成'}</small>{current&&!candidate&&<button title={current.react?"公开当前版本的 React 全栈预览":"公开当前应用及其现有数据的副本"} disabled={busy||(!current.react&&(health.pending>0||health.failed||!health.ready))} onClick={publish}>{state.slug?'重新发布':'发布'}</button>}{candidate&&<div><button className="quiet" disabled={busy&&candidate.status!=='generating'} onClick={()=>decide('discard',null,candidate.status==='generating')}>放弃</button> <button disabled={busy||health.pending>0||(!candidate.react&&(!health.ready||health.version!==candidate.id||health.failed))||candidate.status!=='preview'} onClick={()=>decide('adopt')}>采用</button></div>}</div>
  {current&&<div className="publication">
    <button className="quiet" disabled={busy} onClick={()=>history?setHistory(null):versionAction('history')}>历史版本</button>
    {history&&<><select aria-label="选择历史版本" value={selected} onChange={e=>selectVersion(e.target.value)}>
      {history.map(v=><option key={v.id} value={v.id}>{new Date(v.created_at).toLocaleString()} · {v.id.slice(0,8)}{v.id===current.id?'（当前）':''}</option>)}
    </select><button disabled={busy||!!candidate||!selected||selected===current.id||health.pending>0} onClick={()=>versionAction('restore')}>恢复所选版本</button></>}
    <button className="quiet" disabled={busy} onClick={()=>versionAction('export')}>导出源码</button>
  </div>}
  {state?.slug&&<div className="publication"><a href={'/p/'+state.slug} target="_blank" rel="noreferrer">打开作品 ↗</a><button className="quiet" onClick={copyLink}>{copied?'已复制':'复制公开链接'}</button></div>}
  {err&&<div className="notice" role="alert">{err} {repair&&<button disabled={busy} onClick={retry}>舍弃本次试用并修订</button>}</div>}
  <div className="surface" inert={busy||candidate?.status==='generating'?true:undefined}>{preview?.react?<div className="frame">
    {preview.preview_url&&!previewExpired&&!busy?<ReactPreview title="React 应用预览" url={preview.preview_url} project={id} version={preview.id} lock={lock} onError={report} onPending={pending=>setHealth(h=>({...h,pending}))}/>:<p>{busy?'正在准备预览…':'此 React 版本需要启动沙箱预览。'}</p>}
    <button className="quiet" disabled={busy} onClick={restartPreview}>{preview.preview_url?'重新启动预览':'启动预览'}</button>
  </div>:preview?<Preview key={preview.id} project={id} version={preview} lock={lock} onStatus={h=>setHealth({...h,version:preview.id})} onReady={()=>{}} onError={runtimeError}/>:<p>{busy?'正在生成应用…':'生成后将在这里预览'}</p>}</div></section></main>
}
