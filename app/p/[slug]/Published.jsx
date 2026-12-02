'use client';
import {useCallback,useRef,useState} from 'react';
import Preview from '../../Preview';
export default function Published({snapshot}){
  const lock=useRef(false);
  const [error,report]=useState('');
  const visitorStore=useCallback(({type,key,value})=>{
    if(typeof key!=='string'||!key.length||key.length>80)throw Error('无效数据键');
    const storageKey='atoms:trial:'+snapshot.revision+':'+key;
    if(type==='get'){
      const saved=localStorage.getItem(storageKey);
      return {value:saved===null?(Object.hasOwn(snapshot.seed,key)?snapshot.seed[key]:null):JSON.parse(saved)};
    }
    const data=JSON.stringify(value);
    if(!data||data.length>32768)throw Error('数据超过保存上限');
    localStorage.setItem(storageKey,data);
    return {saved:true};
  },[snapshot]);
  return <main className="canvas"><div className="bar"><strong>已发布作品</strong><small>试用数据保存在当前浏览器</small></div>
    {error&&<p role="alert">{error}</p>}
    <div className="surface"><Preview version={{id:snapshot.revision,html:snapshot.html}} visitorStore={visitorStore} lock={lock} onStatus={()=>{}} onReady={()=>{}} onError={report}/></div>
  </main>;
}
