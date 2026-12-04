'use client';
import {useEffect,useState} from 'react';
import {api} from '../lib/client';
export default function Home({live}){
  const [projects,list]=useState([]),[prompt,edit]=useState(''),[error,report]=useState(''),[busy,working]=useState(true);
  useEffect(()=>{api('list').then(list).catch(e=>report(e.message)).finally(()=>working(false))},[]);
  async function create(e){
    e.preventDefault();if(busy||!prompt.trim())return;
    working(true);try{
      const {id}=await api('create',{prompt});
      sessionStorage.setItem('prompt:'+id,prompt);
      if(live)sessionStorage.setItem('react:'+id,'1');
      location.assign('/studio/'+id);
    }catch(e){report(e.message);working(false)}
  }
  return <main className="home"><section className="hero"><small>{live?'AI 生成':'离线待办示例'}</small><h1>今天想做个<br/><em>什么应用？</em></h1>
  <form onSubmit={create} className="compose"><textarea aria-label="应用需求" value={prompt} maxLength={2400} onChange={e=>edit(e.target.value)} placeholder="描述你的想法，例如：做一个可以添加、完成和删除任务的待办应用。"/><footer><button type="button" className="quiet" onClick={()=>edit('做一个可以添加、完成和删除任务的待办应用。')}>填入待办示例</button><button disabled={busy||!prompt.trim()}>创建应用</button></footer></form></section>
  {error&&<p role="alert">{error}</p>}
  {!!projects.length&&<section className="projects"><h2>最近项目</h2>{projects.map(p=><a key={p.id} href={'/studio/'+p.id}>{p.title}<span>↗</span></a>)}</section>}</main>
}
