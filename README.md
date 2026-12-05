# Atoms Studio

Atoms Studio 将自然语言需求生成可运行的 React + Node.js 应用。前端构建和后端服务运行在 Vercel Sandbox 中。修改先进入候选试用，可采用、放弃或恢复历史版本。作品可以通过固定链接分享，也可以导出为独立工程。

- [在线工作台](https://atoms-demo-bice.vercel.app)
- [公开计数器示例](https://atoms-demo-bice.vercel.app/p/d93d69d5-cd69-4331-83eb-09547651739b)
- [V3 实现方案](docs/Atoms-Demo-实现方案V3.md) · [V3 实现说明](docs/Atoms-Demo-V3-实现说明.md)

## 快速体验

1. 在首页输入「做一个运动打卡应用，能按运动类型记录打卡」，点击「创建应用」。线上默认生成 React 前端和 Node.js 后端。
2. 保存一条记录，再用对话提出修改。候选版继承当前版本的业务数据，可先试用，再点击「采用」或「放弃」。
3. 打开「历史版本」，选择任意已采用版本并恢复。恢复会创建一个新的当前版本，复制所选版本的源码和保存的数据。点击「启动预览」可重新构建并运行它。
4. 从当前版本点击「发布」并复制公开链接。访客进入后点击「启动预览」。重新发布会把同一个链接更新为新的源码快照。
5. 点击「导出源码」下载当前或选中的历史版本。React 版本导出 ZIP，包括前后端代码、依赖清单和启动说明。已有 HTML 版本支持原有预览、发布和 HTML 下载。

## 架构与数据

Next.js 工作台向 ModelScope 请求工程文件。默认模型为 `deepseek-ai/DeepSeek-V4.1-Flash-1017`，输出额度由 ModelScope 决定。Vercel Sandbox 在独立微虚拟机中安装固定依赖、运行 Vite 构建，并启动生成的 Node.js 服务。安装阶段的出站网络仅限 npm registry，安装脚本禁用，构建与运行阶段禁用出站网络。

Supabase 保存项目、匿名会话归属、对话、版本和 Studio 业务数据。Studio 通过 HttpOnly Cookie 识别项目所有者。清除 Cookie 后，本浏览器将失去该匿名项目的编辑入口。

| 场景 | `window.AtomsStore` 数据位置 |
| --- | --- |
| Studio 当前版和候选版 | Supabase，按版本隔离。候选版基于生成时的快照。 |
| React 公开作品 | 访客浏览器，按公开链接隔离。刷新可恢复。 |
| 解压运行的 React 工程 | 当前浏览器的本地存储。 |

生成的 React 页面可调用 `await window.AtomsStore.get(key)` 和 `await window.AtomsStore.set(key, value)`。键最多 80 字符，单个 JSON 值最多 32 KiB。缺失键返回 `null`。界面应等待写入确认。公开访客共享后端计算服务，生成的 Node.js API 应保持无状态。访客数据可在同一浏览器恢复，跨设备访客同步尚未实现。

沙箱每次运行 10 分钟。Studio 和公开作品页在会话接近 9 分钟时自动申请续启，切回标签页时也会检查。运行中的后端进程和沙箱本地文件随会话结束清除，通过 `AtomsStore` 保存的数据可在新会话中恢复。

## 本地启动

要求 Node.js 22.19 或更新版本，推荐 Node.js 24。

~~~sh
npm ci
cp .env.example .env.local
npm run dev
~~~

打开 [本地工作台](http://localhost:3000)。省略 `DATABASE_URL` 时，单进程本地开发使用磁盘上的 PGlite。省略 `MODELSCOPE_API_KEY` 时，首页提供离线待办示例。

启用 React 全栈生成需要 ModelScope 凭据及有效的 Vercel Sandbox 鉴权。使用 Vercel CLI 绑定项目并拉取开发环境的 OIDC 凭据。在已经填写本地配置的情况下，可拉到独立文件，再将 `VERCEL_OIDC_TOKEN` 合并到 `.env.local`，避免覆盖已有设置。

~~~sh
vercel link
vercel env pull .env.sandbox.local --environment=development
~~~

| 变量 | 用途 |
| --- | --- |
| `MODELSCOPE_API_KEY` | ModelScope 服务端凭据 |
| `MODELSCOPE_MODEL` | 可选的 ModelScope 模型 ID |
| `DATABASE_URL` | Supabase 的 PostgreSQL 连接串，Vercel 部署必填 |
| `VERCEL_OIDC_TOKEN` | 本地联调用的短期凭据，Vercel 部署时由平台提供 |
| `DAILY_LIMIT` / `SESSION_LIMIT` | 滚动 24 小时全站和匿名会话的生成次数上限，默认 300 / 30 |

## 部署

1. 新 Supabase 数据库执行 [schema.sql](schema.sql)。已有部署按顺序应用 [数据库迁移](migrations)，以补齐发布快照、React 工程和预览字段。
2. 在 Vercel 导入项目，配置 `DATABASE_URL` 与 `MODELSCOPE_API_KEY`。数据库连接使用 TLS，可选 Supabase 的事务连接池。
3. 确认项目已启用 OIDC 和 Sandbox，然后部署。生产构建命令为 `npm run build`。
4. 从新的浏览器会话验证创建、候选修改、采用、历史恢复、公开访问和工程导出。

## 验收记录

- **公网候选与恢复**。计数器首版保存 1，候选继承 1，采用后保留 2。恢复首版并启动沙箱后，页面与计数回到旧版的 1。
- **工程独立运行**。公网下载的 ZIP 已在空目录解压、安装依赖、通过 Vite 构建，并验证导出的 Node.js 页面与 API。
- **公开发布与隔离**。两位访客在独立浏览器会话操作同一链接，各自的计数隔离，刷新保留本人的数据，作者版本数据仍保持原值。
- **沙箱续启**。在生产作品页模拟临近到期，验证页面会重新请求运行环境并切换到新预览。

~~~sh
npm test
npm run build
~~~

自动化测试覆盖数据库版本恢复、候选并发、会话隔离和过期结果拒绝。浏览器验收覆盖生成项目与沙箱运行。
