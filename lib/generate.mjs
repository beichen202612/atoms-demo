import {Readable} from 'node:stream';
import {createInterface} from 'node:readline';
import {example} from './example.mjs';
export async function generate({prompt,html,schema}) {
  if(!process.env.MODELSCOPE_API_KEY){
    if(!html && /待办|任务/.test(prompt)) return example(/优先级/.test(prompt));
    if(html && /优先级/.test(prompt)) return example(true);
    throw Error('离线示例支持创建待办和添加优先级。自由生成需要配置 MODELSCOPE_API_KEY。');
  }
  const signal = AbortSignal.timeout(100000);
  const first = await requestDocument({prompt, html, schema, signal});
  if (first.finishReason !== 'length') return completeDocument(first);

  const retry = await requestDocument({prompt, html, schema, signal, compact: true});
  return completeDocument(retry);
}

async function requestDocument({prompt, html, schema, signal, compact = false, system}) {
  const start=Date.now();
  const res=await fetch('https://api-inference.modelscope.cn/v1/chat/completions',{method:'POST',signal,headers:{Authorization:'Bearer '+process.env.MODELSCOPE_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({
    model:process.env.MODELSCOPE_MODEL||'deepseek-ai/DeepSeek-V4.1-Flash-1017',stream:true,
    thinking:{type:'disabled'},enable_thinking:false,
    messages:[{role:'system',content:system ?? ('生成中文单页应用，实现应简洁，优先完成核心交互。仅输出完整 <!doctype html><html><head>...</head><body>...</body></html>。所有资源内联，禁止外部请求、表单导航和浏览器存储。页面运行在工作台 iframe 中，宿主在你的脚本之前已注入真实 window.AtomsStore。直接 await window.AtomsStore.get(key) 和 await window.AtomsStore.set(key,value)；缺失的键返回 null。禁止声明、模拟、覆盖 AtomsStore，禁止提供独立运行的 fallback。初始化读取与渲染成功后直接调用 window.AtomsStore.ready() 一次；等待数据保存确认并显示错误。保留旧数据字段与键名，兼容新增字段的默认值。用户数据通过 textContent 展示。' + (compact ? '上一次生成被截断。保留原有功能和数据格式，只做所需改动。合并重复样式，省略说明和注释，务必输出完整页面。' : '修改时保留无关样式、已有功能和数据格式，避免扩写。'))}, {role:'user',content:JSON.stringify({requirement:prompt,previousHtml:html,dataSchema:schema})}]
  })});
  if(!res.ok) throw Error('模型请求失败（'+res.status+'），请检查服务配置或重试。');
  let answer = '';
  let finishReason;
  const lines = createInterface({input: Readable.fromWeb(res.body), crlfDelay: Infinity});
  for await (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') break;
    if (!payload) continue;
    const event = JSON.parse(payload);
    if (event.error) throw Error('ModelScope 生成中断，请重试。');
    const choice = event.choices?.[0];
    answer += choice?.delta?.content ?? '';
    if (choice?.finish_reason) finishReason = choice.finish_reason;
    if (answer.length > 100000) throw Error('生成文档过长，请缩小需求。');
  }
  console.info('generation',{durationMs:Date.now()-start,finish:finishReason});
  return {answer, finishReason};
}

function completeDocument({answer, finishReason}){
  // Some responses wrap the document in Markdown or add a short explanation.
  const output = answer.match(/<!doctype\s+html\s*>[\s\S]*?<\/html\s*>/i)?.[0];
  if (finishReason === 'length') throw Error('模型已达到输出上限，未生成完整应用。自动重试后仍未生成完整应用，请将改动拆成更小的步骤。');
  if (!output || finishReason !== 'stop') throw Error('输出文档不完整，请重试。');
  return output;
}

export async function generateReactProject({prompt, files}) {
  if (!process.env.MODELSCOPE_API_KEY) throw Error('请配置模型服务后生成 React 工程。');
  const system = '生成一个 React 19 + Vite + Node.js 全栈应用，仅返回一个 JSON 对象，值必须是源码字符串。必需文件 index.html、src/main.jsx、server.mjs，可选 src/style.css。使用显式 import React。只使用 react、react-dom 和 Node 内置模块。server.mjs 使用 node:http 并监听 0.0.0.0 和 process.env.PORT，提供 dist 的静态页面与资源，并实现实际业务 API；React 使用相对 URL 调用 API。业务状态使用宿主注入的异步 window.AtomsStore.get(key) 和 set(key,value)，缺失时返回 null。所有用户业务数据通过该接口存取，保留旧版的键及数据结构。禁止自己实现或覆盖 AtomsStore。Node.js 后端只实现无状态业务 API，禁止在进程内或文件中保存访客数据。应用仅在短期预览沙箱运行。若提供旧工程，保留已有接口并仅修改所需功能。';
  const {answer,finishReason} = await requestDocument({
    prompt, html: files, signal: AbortSignal.timeout(80000), system,
  });
  if (finishReason !== 'stop') throw Error('React 工程输出不完整，请重试。');
  try { return JSON.parse(answer.trim().replace(/^`{3}(json)?\s*/i,'').replace(/\s*`{3}$/,'')); }
  catch { throw Error('模型未返回有效的工程文件 JSON。'); }
}
