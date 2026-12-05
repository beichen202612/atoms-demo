# Atoms Studio

一个支持候选试用的单页应用生成工作台。输入需求建立项目，再用自然语言修改应用。每个候选拥有自己的业务数据副本；采用时切换当前版本，放弃时继续使用原来的代码与数据。

## 本地启动

使用 Node.js 22 和 npm，在本目录执行：

```sh
npm ci
npm run dev
```

打开 http://localhost:3000 。默认使用磁盘上的嵌入式 PostgreSQL（PGlite，目录为 .atoms-data），重启后可用同一浏览器继续项目。本地模式限单进程。无模型密钥时，首页标记“离线待办示例”；支持的示例操作为创建待办和添加优先级。

## 启用真实生成

复制 .env.example 为 .env.local，填入 MODELSCOPE_API_KEY，再重启服务。MODELSCOPE_MODEL 默认 deepseek-ai/DeepSeek-V4.1-Flash-1017。模型接收需求、当前 HTML 与业务字段结构。API 按滚动 24 小时限制全站和匿名会话生成次数，失败调用也占用额度。默认分别为 300 与 30。生成使用 ModelScope 的默认输出额度，模型截断时以更简洁的生成指令自动重试一次。

## Supabase 与部署

1. 在新的 Supabase 数据库运行 schema.sql。四张表启用 RLS；浏览器通过 Next.js 调用，服务端使用有表访问权限的数据库连接。
2. 设置 DATABASE_URL 为该数据库带 TLS 的 PostgreSQL 连接字符串。部署到 Vercel 时可使用 Supabase 的事务连接池。
3. 将本目录作为 Next.js 项目根目录，配置 DATABASE_URL、MODELSCOPE_API_KEY 和可选的模型及额度变量。构建命令为 npm run build。一次生成含重试共用 100 秒超时，请保证托管环境支持对应请求时长。
4. 用全新浏览器会话测试公网入口。项目通过随机 HttpOnly cookie 绑定，数据库只存令牌摘要。清除 cookie 后无法找回原项目。

## 验收

1. 首页填入待办示例，生成首版，添加三条待办后刷新。
2. 输入“给任务增加优先级，高优先级排在前面”。删除一条，放弃，检查三条记录均恢复。
3. 再生成候选，调高第三项优先级，采用并刷新，检查第三项排在最前。
4. 两个标签页同时修改同一项目，应只有一个活动候选。在另一匿名会话打开项目 URL，应提示项目不存在。

运行 npm test 验证数据库隔离、并发创建、采用、放弃、失败释放和迟到结果；运行 npm run build 检查生产构建。

## 实现边界

单文件 HTML 在 sandbox iframe 中运行，默认禁止外部脚本、资源和数据请求。宿主负责存储与错误反馈。沙箱仍共享浏览器计算资源。每个数据键最大 32 KiB，每版最多 32 个键，适用于小型单页工具。只有同一个匿名会话可以继续编辑，首版聚焦单用户、单候选流程。

## 发布作品

在 Studio 采用版本后点击「发布」，再点击「复制公开链接」。发布会复制当前应用和当时的数据，任何持链接者都能试用。访客修改保存在自己的浏览器中。后续编辑在点击「重新发布」后更新到同一个链接，新一轮试用从新快照开始。已有数据库升级时运行 migrations/001-publications.sql。

## React 全栈预览

启用模型服务后，工作台的「创建应用」入口通过 ModelScope 生成 React/Vite 页面和 Node.js 后端，使用 Vercel Sandbox 构建前端并启动后端。Vercel 部署通过项目 OIDC 认证。本地联调需拉取有效的开发 OIDC，并使用 Node.js 22.19 或以上版本。升级已有数据库时，在运行新版本前应用 migrations/002-react-projects.sql。

生成的源码随版本保存在数据库，可恢复已采用的版本，并下载含 package.json 的 ZIP。沙箱预览会话持续 10 分钟，可按需重启。生成后端在沙箱内写入的状态随会话结束而清除。已有 HTML 应用仍可使用原来的预览、存储和发布功能。

React 项目也可在 Studio 点击「发布」。访客打开固定链接后点击「启动预览」，共享该发布版本的临时后端。升级已有数据库时需应用 migrations/003-react-publications.sql。

### React 业务存储

React 页面可调用 `await window.AtomsStore.get(key)` 和 `await window.AtomsStore.set(key, value)`。键最大 80 字符，值为 JSON，单值最大 32 KiB。缺失键返回 null。应等待写入成功后更新保存状态。

Studio 通过宿主桥接将数据保存到 Supabase 的版本数据表。生成候选时复制数据，采用时切换副本，恢复历史时复制所选版本的数据。公开预览把业务数据保存在各访客自己的浏览器中，按公开链接隔离。公开后端计算服务共享，生成的业务 API 应保持无状态。导出的工程直接打开时使用当前浏览器的本地存储。
