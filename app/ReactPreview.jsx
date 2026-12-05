'use client';
import {useEffect,useRef} from 'react';
import {api} from '../lib/client';

export default function ReactPreview({url,project,version,slug,onError,onPending,lock,title}){
  const frame=useRef(null);
  const callbacks=useRef({});
  callbacks.current={onError,onPending};
  useEffect(()=>{
    let active=true;
    let pending=0;
    let queue=Promise.resolve();
    const origin=new URL(url).origin;
    function receive(e){
      const source=frame.current?.contentWindow;
      const d=e.data;
      if(e.source!==source||e.origin!==origin||d?.type!=='atoms-storage'||!['get','set'].includes(d.action))return;
      const frozen=lock?.current;
      callbacks.current.onPending?.(++pending);
      queue=queue.then(async()=>{
        let result,error;
        try{
          if(!active)return;
          if(typeof d.key!=='string'||!d.key.length||d.key.length>80)throw Error('无效数据键');
          if(d.action==='set'&&(d.value===undefined||new TextEncoder().encode(JSON.stringify(d.value)).length>32768))throw Error('数据超过保存上限');
          if(slug){
            const key='atoms:react:visitor:'+slug+':'+d.key;
            if(d.action==='get')result=JSON.parse(localStorage.getItem(key));
            else{localStorage.setItem(key,JSON.stringify(d.value));result=true}
          }else{
            if(frozen&&d.action==='set')throw Error('版本切换中，请稍后重试。');
            const r=await api(d.action,{project,version,key:d.key,value:d.value});
            result=d.action==='get'?r.value:r.saved;
          }
        }catch(err){
          error=err.message;
          if(active)callbacks.current.onError?.(error);
        }finally{
          pending--;
          if(active){
            callbacks.current.onPending?.(pending);
            source.postMessage({type:'atoms-storage-result',id:d.id,result,error},origin);
          }
        }
      });
    }
    addEventListener('message',receive);
    if(frame.current)frame.current.src=url;
    return ()=>{active=false;removeEventListener('message',receive);callbacks.current.onPending?.(0)};
  },[url,project,version,slug,lock]);
  return <iframe ref={frame} title={title} sandbox="allow-scripts allow-forms allow-same-origin"/>;
}
