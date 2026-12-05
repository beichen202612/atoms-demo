# Atoms Demo V3 实现方案

> 从自然语言需求生成可运行的 React 前端和 Node.js 后端。工作台在 Vercel Sandbox 中构建和运行工程，支持候选试用、历史恢复及源码下载。

## 0. 产品定义

| 必验能力 | 交付行为 |
| --- | --- |
| React 工程生成 | 线上首页统一使用「创建应用」，生成 React/Vite 页面与 Node.js 后端源码。 |
| 后台执行沙箱 | 在独立微虚拟机中安装依赖、构建前端、运行生成的后端，并通过预览端口提供访问。 |
| 任意历史恢复 | 从任意已采用版本恢复为新的当前版本，保留已有历史，可再次切换。 |
| 源码导出 | 当前或历史 React 版本可下载工程 ZIP。已有 HTML 版本可下载 HTML 源码。 |

## 1. 关键取舍

- 采用固定的 React、Vite 和 Node.js 工程结构。生成文件范围可控，稳定复现所需的依赖随导出工程提供。
- 工作台与生成程序分开运行。Supabase 保存项目、版本和源码，Vercel Sandbox 提供可重建的运行环境。
- 沿用候选试用和显式采用。用户可先检查修改后的页面及接口，再决定是否切换当前版本。

## 2. 架构

~~~text
Next.js 工作台 → ModelScope DeepSeek → React / Node.js 工程文件
       │                                   │
       ├──── Supabase 保存项目及版本 ────────┤
       └──── Vercel Sandbox 安装、构建、运行 ── 预览 URL
~~~

## 3. 生成与运行链路

1. 用户提交需求。服务端创建候选记录，调用模型生成 index.html、src/main.jsx、server.mjs，以及可选的 src/style.css。
2. 服务端检查文件名与必需入口，写入固定的 package.json。沙箱安装依赖时限制外部网络到 npm registry，并关闭安装脚本。
3. 沙箱关闭出站网络后写入生成文件，运行 Vite 构建，启动生成的 Node.js 服务。后端提供构建产物与实际业务 API，React 通过相对路径调用 API。
4. 根路径探测成功后保存源码及预览 URL。首次 React 生成成功后自动采用，后续版本由用户采用或放弃。

## 4. 数据模型

沿用项目、版本及版本数据表。React 工程文件保存到 versions.project_files，另存预览 URL 和启动时间。已有数据库通过 002-react-projects.sql 添加字段。

## 5. 候选、历史与导出

生成候选使用当前 React 工程作为修改基础。恢复历史时，在数据库事务里复制所选版本的源码及版本库数据，创建新的当前版本。恢复后的 React 版本可重新启动预览。导出包含生成的前端、后端、package.json 和启动说明，解压后可在 Node.js 24 环境构建并运行。

## 6. 验收顺序

依次验证公网生成 React 工程、页面调用真实后端 API、发起修改并试用候选、恢复较早版本并重新启动、下载并解压源码。已有 HTML 项目另行验证打开、预览和发布兼容性。

## 7. 实现入口

- lib/generate.mjs 负责模型请求和工程文件解析。
- lib/project-sandbox.mjs 负责安装依赖、构建、启动和探测。
- lib/store.mjs 负责候选状态、源码存储和历史恢复。
- app/Studio.jsx 提供预览、版本选择及源码导出操作。

## 8. 部署

工作台运行于 Vercel，模型和数据库配置通过服务端环境变量提供。Sandbox 使用 Vercel 项目 OIDC。升级现有 Supabase 时先应用数据库迁移，再发布工作台。

## 9. 交付清单

- [线上工作台](https://atoms-demo-bice.vercel.app)
- [公开源码与本地启动说明](https://github.com/beichen202612/atoms-demo)
- [V3 源码提交](https://github.com/beichen202612/atoms-demo/commit/cb89eaffb2f6612c0323c256f0bb95e0995827ee)

## 10. 说明文档

[Atoms Demo V3 实现说明](Atoms-Demo-V3-实现说明.md)

## 11. 边界与后续验证

React 沙箱会话为 10 分钟。源码与 Studio 中通过 AtomsStore 保存的业务数据随版本持久化。公开预览共享后端计算服务，访客通过 AtomsStore 保存的数据按公开链接存入各自浏览器。生成的后端 API 应保持无状态。

公网已串联验证 React 候选继承计数 1、修改后采用计数 2、恢复历史后重启沙箱回到计数 1。公开环境验证了两位访客相互隔离，并可在同一浏览器刷新恢复数据。实际下载的 ZIP 已在空目录完成解压、安装依赖、Vite 构建和 Node.js API 验证。
