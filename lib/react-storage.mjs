// Installed before the application entry point by the HTML build.
function installStorage() {
  let sequence = 0;
  async function request(action, key, value) {
    if (typeof key !== 'string' || !key.length || key.length > 80) throw Error('无效数据键');
    if (action === 'set' && new TextEncoder().encode(JSON.stringify(value)).length > 32768) throw Error('数据超过保存上限');
    if (window.parent === window) {
      const name = 'atoms:standalone:' + key;
      if (action === 'get') return JSON.parse(localStorage.getItem(name));
      localStorage.setItem(name, JSON.stringify(value));
      return true;
    }
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      function finish(error, result) {
        clearTimeout(timer);
        removeEventListener('message', reply);
        if (error) reject(Error(error)); else resolve(result);
      }
      function reply(event) {
        if (event.source !== parent || event.data?.type !== 'atoms-storage-result' || event.data.id !== id) return;
        finish(event.data.error,event.data.result);
      }
      const timer = setTimeout(() => finish('存储请求超时'), 20000);
      addEventListener('message', reply);
      parent.postMessage({type:'atoms-storage',action,id,key,value}, '*');
    });
  }
  window.AtomsStore = {get:key=>request('get',key),set:(key,value)=>request('set',key,value)};
}

export function withReactStorage(files) {
  const script = '<script>(' + installStorage.toString() + ')()</script>';
  const html = files['index.html'];
  const head = /<head\b[^>]*>/i;
  const doctype = /^\s*<!doctype\b[^>]*>/i;
  return {...files,'index.html':head.test(html) ? html.replace(head,tag=>tag+script)
    : doctype.test(html) ? html.replace(doctype,tag=>tag+script) : script+html};
}
