#!/usr/bin/env node
/**
 * scripts/doctor.mjs — 环境体检（真跑，不猜）
 *
 * 用法：
 *   node scripts/doctor.mjs                # 检查全部组件
 *   node scripts/doctor.mjs --json         # 机器可读（给 AI 或 CI 用）
 *
 * 输出三态：
 *   ok    = 已装且可用（版本达标）
 *   warn  = 建议/可选组件缺失，或版本可疑（不阻塞开工）
 *   fail  = 必需组件缺失或版本过低（**进程非零退出**）
 *
 * 为什么要有这个脚本：前端九成的"莫名其妙失败"是环境问题（Node 版本、包管理器不一致、
 * Playwright 内核没装、registry 不通）。先体检再排代码，能省掉一半冤枉路。
 * 设计约束：只用 Node 标准库（同事无需 npm install），每条命令带超时。
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const JSON_OUT = argv.includes('--json');
const MIN_NODE = '20.19';
const MIN_PNPM = '9.0';

const results = [];
const add = (entry) => results.push(entry);

function run(command, args, { timeout = 15_000 } = {}) {
  try {
    const out = execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout,
      shell: process.platform === 'win32', // Windows 上 pnpm/git 是 .cmd
    });
    return { ok: true, out: (out || '').trim() };
  } catch (error) {
    const out = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    return { ok: false, out };
  }
}

/** 提取输出里第一个像版本的片段 */
function pickVersion(text) {
  const match = /(\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?)/.exec(text || '');
  return match ? match[1] : '';
}

/** semver 比较（只比 major.minor.patch）：actual < minimum 返回负数 */
function compareVersion(actual, minimum) {
  const left = actual.split('.').map((item) => Number.parseInt(item, 10) || 0);
  const right = minimum.split('.').map((item) => Number.parseInt(item, 10) || 0);
  for (let index = 0; index < 3; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/* ── 1. Node ─────────────────────────────────────────────────────────────── */
{
  const version = process.versions.node;
  const ok = compareVersion(version, MIN_NODE) >= 0;
  add({
    id: 'node',
    label: `Node.js（>= ${MIN_NODE}）`,
    level: 'required',
    status: ok ? 'ok' : 'fail',
    version,
    detail: ok ? '满足 Vite 6 / Vitest / 本骨架要求' : `版本过低：需要 >= ${MIN_NODE}（${process.execPath}）`,
    hint: ok ? '' : '去 https://nodejs.org 安装 LTS（或用 nvm/fnm 切版本）后重跑本脚本',
  });
}

/* ── 2. pnpm ─────────────────────────────────────────────────────────────── */
{
  const result = run('pnpm', ['--version']);
  const version = pickVersion(result.out);
  const ok = result.ok && version !== '' && compareVersion(version, MIN_PNPM) >= 0;
  add({
    id: 'pnpm',
    label: `pnpm（>= ${MIN_PNPM}）`,
    level: 'required',
    status: ok ? 'ok' : 'fail',
    version,
    detail: ok ? '包管理器就绪' : result.out ? `版本过低或输出异常：${result.out.split('\n')[0]}` : '未找到 pnpm',
    hint: ok ? '' : 'npm i -g pnpm（或 corepack enable pnpm）；装完重跑本脚本',
  });
}

/* ── 3. git ──────────────────────────────────────────────────────────────── */
{
  const result = run('git', ['--version']);
  const version = pickVersion(result.out);
  add({
    id: 'git',
    label: 'git',
    level: 'required',
    status: result.ok && version ? 'ok' : 'fail',
    version,
    detail: result.ok ? '版本控制就绪（pnpm-lock.yaml 与生成物必须入库）' : '未找到 git',
    hint: result.ok ? '' : '安装 Git for Windows / git（macOS: xcode-select --install）',
  });
}

/* ── 4. registry / 网络（建议项：失败只给出镜像建议，不阻塞）──────────────── */
{
  const result = run('pnpm', ['view', 'react', 'version'], { timeout: 10_000 });
  const version = pickVersion(result.out);
  add({
    id: 'registry',
    label: 'npm registry 可达性',
    level: 'warn',
    status: result.ok && version ? 'ok' : 'warn',
    version,
    detail: result.ok ? `可访问，react 最新版本解析为 ${version}` : 'pnpm view 失败（网络/代理/registry 配置）',
    hint: result.ok ? '' : '换镜像：pnpm config set registry https://registry.npmmirror.com（或确认代理）',
  });
}

/* ── 5. Playwright CLI（可选：只在要跑 e2e 时需要）──────────────────────── */
{
  const result = run('pnpm', ['exec', 'playwright', '--version'], { timeout: 20_000 });
  const version = pickVersion(result.out);
  add({
    id: 'playwright',
    label: 'Playwright CLI（可选，e2e 用）',
    level: 'warn',
    status: result.ok && version ? 'ok' : 'warn',
    version,
    detail: result.ok ? 'CLI 可用' : '未安装或当前目录没有 node_modules（先 pnpm install）',
    hint: result.ok ? '' : '项目内 pnpm add -D @playwright/test && pnpm exec playwright install chromium',
  });
}

/* ── 6. Playwright 浏览器内核（可选）────────────────────────────────────── */
{
  const cacheDir =
    process.platform === 'win32'
      ? join(process.env.LOCALAPPDATA ?? homedir(), 'ms-playwright')
      : process.platform === 'darwin'
        ? join(homedir(), 'Library', 'Caches', 'ms-playwright')
        : join(homedir(), '.cache', 'ms-playwright');
  const exists = existsSync(cacheDir);
  add({
    id: 'playwright-browser',
    label: 'Playwright 浏览器内核（可选）',
    level: 'warn',
    status: exists ? 'ok' : 'warn',
    version: '',
    detail: exists ? `已安装：${cacheDir}` : `未找到：${cacheDir}（不装不影响 dev/单测）`,
    hint: exists ? '' : 'pnpm exec playwright install chromium（只跑 e2e 时需要）',
  });
}

/* ── 7. 若当前目录是生成工程：node_modules / 锁文件 ─────────────────────── */
{
  const inProject = existsSync(join(process.cwd(), 'package.json'));
  if (inProject) {
    const hasModules = existsSync(join(process.cwd(), 'node_modules'));
    add({
      id: 'node_modules',
      label: '当前工程依赖（可选）',
      level: 'warn',
      status: hasModules ? 'ok' : 'warn',
      version: '',
      detail: hasModules ? 'node_modules 就绪' : '还没有 node_modules',
      hint: hasModules ? '' : '在工程根执行 pnpm install（首次会生成 pnpm-lock.yaml，必须提交）',
    });
    const hasLock = existsSync(join(process.cwd(), 'pnpm-lock.yaml'));
    add({
      id: 'lockfile',
      label: 'pnpm-lock.yaml（可选）',
      level: 'warn',
      status: hasLock ? 'ok' : 'warn',
      version: '',
      detail: hasLock ? '锁文件存在（记得提交）' : '没有锁文件（安装后生成；CI 用 --frozen-lockfile）',
      hint: hasLock ? '' : 'pnpm install 后 git add pnpm-lock.yaml',
    });
  }
}

/* ── 输出 ────────────────────────────────────────────────────────────────── */
const requiredFails = results.filter((item) => item.level === 'required' && item.status !== 'ok');
const summary = {
  ok: results.filter((item) => item.status === 'ok').length,
  warn: results.filter((item) => item.status === 'warn').length,
  fail: results.filter((item) => item.status === 'fail').length,
  total: results.length,
};

if (JSON_OUT) {
  console.log(JSON.stringify({ platform: process.platform, arch: process.arch, node: process.versions.node, results, summary }, null, 2));
  process.exit(requiredFails.length ? 1 : 0);
}

const icon = { ok: '✅', warn: '⚠️ ', fail: '❌' };
console.log(`\n环境体检 · ${process.platform}/${process.arch} · Node ${process.versions.node}\n`);
for (const item of results) {
  console.log(`${icon[item.status]} ${item.id.padEnd(20)} ${item.label}`);
  if (item.version) console.log(`   ${' '.repeat(23)}版本 ${item.version}${item.detail ? ' ｜ ' + item.detail : ''}`);
  else if (item.detail) console.log(`   ${' '.repeat(23)}${item.detail}`);
  if (item.hint) console.log(`   ${' '.repeat(23)}→ ${item.hint}`);
}
console.log('\n── 结论 ──');
console.log(`ok=${summary.ok} warn=${summary.warn} fail=${summary.fail}（共 ${summary.total} 项）`);
if (requiredFails.length) {
  console.error(`\n❌ 必需组件缺 ${requiredFails.length} 项：${requiredFails.map((item) => item.id).join(', ')}`);
  console.error('   按上面的 → 提示补齐，然后**重跑本脚本**自证（不要凭"我记得装过"）。\n');
  process.exit(1);
}
console.log('\n✅ 必需组件齐全（warn 项不阻塞开工，按提示按需处理）。\n');
