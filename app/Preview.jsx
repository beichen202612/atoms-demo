'use client';
import {useEffect,useRef} from 'react';
import {api} from '../lib/client';
function runtime(channel){
  const waiting=new Map();
  function send(type,params={}){parent.postMessage({channel,type,...params},'*')}
  function request(type,params){
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{waiting.delete(id);reject(Error('数据请求超时'))},20000);
      waiting.set(id,{resolve,reject,timer});
      send(type,{id,...params});
    });
  }
  addEventListener('message',e=>{
    if(e.source!==parent||e.data?.channel!==channel)return;
    const req=waiting.get(e.data.id);
    if(!req)return;
    clearTimeout(req.timer); waiting.delete(e.data.id);
    if(e.data.error)req.reject(Error(e.data.error));else req.resolve(e.data.value);
  });
  addEventListener('error',e=>send('error',{message:e.message||'资源加载失败'}));
  addEventListener('unhandledrejection',e=>send('error',{message:String(e.reason)}));
  window.AtomsStore={get:key=>request('get',{key}),set:(key,value)=>request('set',{key,value}),ready:()=>send('ready')};
}
export default function Preview({version,project,onStatus,onReady,onError,lock,visitorStore}){
  const container=useRef(null), callbacks=useRef({});
  callbacks.current={onStatus,onReady,onError};
  useEffect(()=>{
    const frame=document.createElement('iframe'),channel=crypto.randomUUID();
    frame.title='应用预览';frame.sandbox='allow-scripts allow-forms';
    const failedKeys=new Set();
    let pending=0,ready=false,disposed=false,crashed=false;
    const status=()=>callbacks.current.onStatus({ready:ready&&!crashed,pending,failed:failedKeys.size>0});
    const crash=message=>{crashed=true;clearTimeout(timer);status();callbacks.current.onError(String(message).slice(0,500))};
    const timer=setTimeout(()=>crash('初始化超时，请检查应用或重新生成。'),15000);
    let queue=Promise.resolve();
    function receive(e){
      const d=e.data;
      if(disposed||e.source!==frame.contentWindow||d?.channel!==channel)return;
      if(d.type==='ready'){
        if(!ready&&!crashed){ready=true;clearTimeout(timer);status();callbacks.current.onReady()}
        return;
      }
      if(d.type==='error'){crash(d.message);return}
      if(!['get','set'].includes(d.type))return;
      const frozen=lock.current;
      pending++;status();
      queue=queue.then(async()=>{
        let value,error;
        try{
          if(frozen&&d.type==='set')throw Error('版本切换中，请刷新后重试');
          const r=visitorStore ? visitorStore(d) : await api(d.type,{project,version:version.id,key:d.key,value:d.value});
          value=d.type==='get'?r.value:r.saved;
          if(d.type==='set')failedKeys.delete(d.key);
        } catch(err){
          error=err.message;
          if(d.type==='set')failedKeys.add(d.key);
          if(!disposed)callbacks.current.onError(error);
        }finally{
          pending--;
          if(!disposed){status();frame.contentWindow.postMessage({channel,id:d.id,value,error},'*')}
        }
      });
    }
    addEventListener('message',receive);
    const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";
    const doc=new DOMParser().parseFromString(version.html,'text/html');
    const meta=doc.createElement('meta');meta.httpEquiv='Content-Security-Policy';meta.content=policy;
    const script=doc.createElement('script');script.textContent='('+runtime.toString()+')('+JSON.stringify(channel)+')';
    doc.head.prepend(meta,script);
    frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;
    container.current.replaceChildren(frame);
    status();
    return ()=>{disposed=true;clearTimeout(timer);removeEventListener('message',receive);frame.remove()};
  },[version.id,version.html,project,lock,visitorStore]);
  return <div className="frame" ref={container}/>;
}
