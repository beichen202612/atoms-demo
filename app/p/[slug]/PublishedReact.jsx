'use client';
import {useState} from 'react';
import usePreviewRenewal from '../../usePreviewRenewal';
import ReactPreview from '../../ReactPreview';

export default function PublishedReact({slug}){
  const [url,setUrl]=useState('');
  const [startedAt,setStartedAt]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function start(){
    setBusy(true);
    setError('');
    try{
      const result=await fetch('/p/'+slug+'/runtime',{method:'POST'});
      const data=await result.json();
      if(!result.ok)throw Error(data.error);
      if(data.pending)throw Error('预览正在启动，请稍后再次点击。');
      setUrl(data.url);
      setStartedAt(data.startedAt);
    }catch(err){setError(err.message)}
    finally{setBusy(false)}
  }
  const expired=usePreviewRenewal(url,startedAt,start,busy);
  return <main className="canvas">
    <div className="bar"><strong>已发布作品</strong><button disabled={busy} onClick={start}>{busy?'启动中…':url?'刷新预览':'启动预览'}</button></div>
    <small>通过应用存储接口保存的数据仅在当前浏览器中可见。</small>
    {error&&<p role="alert">{error}</p>}
    <div className="surface">{url&&!expired&&!busy?<div className="frame"><ReactPreview title="公开 React 应用" url={url} slug={slug} onError={setError}/></div>:<p>{busy?'正在准备预览…':'启动预览后即可使用应用'}</p>}</div>
  </main>;
}
