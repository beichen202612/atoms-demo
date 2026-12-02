import './style.css';
export const metadata={title:'Atoms Studio · 应用工作台'};
export default function Layout({children}){
  return <html lang="zh-CN"><body><header><a className="brand" href="/"><b>✳</b> Atoms <i>Studio</i></a><span>应用工作台</span></header>{children}</body></html>
}
