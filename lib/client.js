export async function api(action,params={}){
  const res=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,action})});
  const data=await res.json();
  if(!res.ok) throw Error(data.error||'请求失败');
  return data.result;
}
