// Offline walkthrough, deliberately limited to the task-list scenario.
export function example(priority) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
body{margin:0;background:#f8f8f3;color:#282e26;font:16px system-ui}main{max-width:550px;margin:9vh auto;padding:32px}h1{font:42px Georgia,serif;margin-bottom:28px}form,li{display:flex;gap:10px;align-items:center}input,button,select{font:inherit;padding:8px;border:1px solid #b8bfae;border-radius:7px}input[type=text],li span{flex:1;min-width:0}button{background:#e4efcb;cursor:pointer}ul{padding:0}li{border-bottom:1px solid #d9ddcf;padding:14px 0}li.done span{text-decoration:line-through;color:#78816f}</style></head>
<body><main><h1>我的待办</h1><form><input type=text required maxlength=120 placeholder="添加一项任务" aria-label="任务名称"><button>添加</button></form><ul></ul></main>
<script>(async()=>{
const store=window.AtomsStore, form=document.querySelector('form'), list=document.querySelector('ul');
let tasks=(await store.get('tasks'))||[];
async function save(next){document.querySelector('main').inert=true;try{await store.set('tasks',next);tasks=next}finally{render();document.querySelector('main').inert=false}}
function patch(id,values){return save(tasks.map(t=>t.id===id?{...t,...values}:t))}
function render(){list.replaceChildren();const sorted=[...tasks];if(${priority})sorted.sort((a,b)=>Number(!!b.high)-Number(!!a.high));
for(const t of sorted){const li=document.createElement('li'), text=document.createElement('span'), check=document.createElement('input'), del=document.createElement('button');
text.textContent=t.name;check.type='checkbox';check.checked=t.done;check.ariaLabel='完成';check.onchange=()=>patch(t.id,{done:check.checked});li.className=t.done?'done':'';li.append(check,text);
if(${priority}){let sel=document.createElement('select');sel.ariaLabel='优先级';sel.add(new Option('普通','0'));sel.add(new Option('高优先级','1'));sel.value=t.high?'1':'0';sel.onchange=()=>patch(t.id,{high:sel.value==='1'});li.append(sel)}
del.textContent='删除';del.onclick=()=>save(tasks.filter(x=>x.id!==t.id));li.append(del);list.append(li)}}
form.onsubmit=async e=>{e.preventDefault();const input=form.querySelector('input');if(input.value.trim()){await save([...tasks,{id:Date.now(),name:input.value.trim(),done:false}]);input.value=''}};render();store.ready()})()</script></body></html>`;
}
