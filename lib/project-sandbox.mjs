import { Sandbox } from '@vercel/sandbox';
import { withReactStorage } from './react-storage.mjs';
import { projectManifest } from './project-manifest.mjs';

const port = 3000;
async function run(sandbox, cmd, args) {
  const result = await sandbox.runCommand({ cmd, args });
  if (result.exitCode !== 0) throw new Error(`沙箱命令失败：${cmd} ${args.join(' ')}`);
}

export async function startProjectSandbox(files) {
  const allowed = ['index.html', 'src/main.jsx', 'server.mjs', 'src/style.css'];
  for (const path of Object.keys(files)) {
    if (!allowed.includes(path) || typeof files[path] !== 'string') {
      throw new Error('工程含有未支持的文件');
    }
  }
  if (allowed.slice(0, 3).some(path => !files[path]?.trim())) {
    throw new Error('工程缺少 React 入口或后端入口');
  }
  const startedAt = new Date().toISOString();
  const sandbox = await Sandbox.create({
    runtime: 'node24',
    ports: [port],
    timeout: 10 * 60 * 1000,
    persistent: false,
    networkPolicy: { allow: ['registry.npmjs.org'] },
  });
  try {
    await sandbox.writeFiles([{ path: 'package.json', content: Buffer.from(JSON.stringify(projectManifest)) }]);
    await run(sandbox, 'npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund']);
    await sandbox.updateNetworkPolicy('deny-all');
    await sandbox.writeFiles(Object.entries(withReactStorage(files)).map(([path, content]) => ({ path, content: Buffer.from(content) })));
    await run(sandbox, 'npm', ['run', 'build']);
    await sandbox.runCommand({
      cmd: 'npm', args: ['start'], env: { PORT: String(port) }, detached: true,
    });
    await run(sandbox, 'curl', ['--fail', '--silent', '--retry', '8', '--retry-connrefused', '--retry-delay', '1', '--max-time', '2', 'http://127.0.0.1:3000/']);
    return { sandbox, url: sandbox.domain(port), startedAt };
  } catch (error) {
    await sandbox.stop().catch(() => {});
    throw error;
  }
}
