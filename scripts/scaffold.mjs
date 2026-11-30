#!/usr/bin/env node
/**
 * scripts/scaffold.mjs — 生成「PC 后台 · React 18」架构骨架（第 0 天脚手架）
 *
 * 用法（在本技能目录执行，--dir 指向目标目录）：
 *   node scripts/scaffold.mjs --dir ../../my-console --name my-console --dry     # 先看清单，不写盘
 *   node scripts/scaffold.mjs --dir ../../my-console --name my-console           # 真生成（默认不覆盖）
 *   node scripts/scaffold.mjs --dir ../../my-console --name my-console --title "运营控制台"
 *   node scripts/scaffold.mjs --dir ../../my-console --name my-console --force   # 覆盖同名文件
 *
 * 设计说明（为什么不是"一大坨模板字符串"）：
 *   生成物全部放在 `templates/` 下，**按真实路径一一对应** —— 可以像读工程一样读它们、
 *   diff 它们、改它们；本脚本只做三件事：读 manifest → 变量替换 → 落地。
 *   直接收益：模板里的反引号、`${}`、中文都不需要转义，"生成器里的转义/编码事故"这一整类问题被消掉。
 *
 * 三条边界（不假装自动化）：
 *   1. 只生成一个浏览器端应用；不含多端/桌面壳（不属于本技能范围）；
 *   2. 不执行 `pnpm install`（网络与镜像不可控）；装依赖由人做，然后按打印的顺序自证；
 *   3. 不生成 pnpm-lock.yaml（锁文件必须由真实安装产生，手写等于假锁定）。
 *
 * 退出码：0=成功（含 --dry）1=参数/清单错误 2=模板不自洽
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TPL_ROOT = join(HERE, '..', 'templates');
const MANIFEST = join(TPL_ROOT, '_manifest.json');

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const index = argv.indexOf(flag);
  return index >= 0 && argv[index + 1] && !argv[index + 1].startsWith('--') ? argv[index + 1] : fallback;
};

if (has('--help') || has('-h')) {
  console.log(`
用法：node scripts/scaffold.mjs --dir <目标目录> [--name <包名>] [--title <标题>] [--dry] [--force]

  --dir     目标目录（相对当前工作目录；不存在会自动创建）
  --name    包名/目录名（默认 pc-console；只保留字母数字-_）
  --title   产品中文名（默认 "PC 控制台"）
  --dry     只打印将生成的文件清单，不写盘
  --force   覆盖已存在的同名文件（默认跳过，避免踩掉别人的代码）
`);
  process.exit(0);
}

const DIR = resolve(argVal('--dir', '.'));
const NAME = (argVal('--name', 'pc-console') || 'pc-console').replace(/[^a-zA-Z0-9-_]/g, '-');
const TITLE = argVal('--title', 'PC 控制台');
const DRY = has('--dry');
const FORCE = has('--force');

/* ── 环境提醒（不阻塞：脚手架是纯 Node 标准库，Node 够新即可）───────────── */
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 20) {
  console.error(`[scaffold] ❌ Node ${process.versions.node} 过旧：本骨架需要 Node >= 20.19（先升级 Node）`);
  process.exit(1);
}

/* ── 读 manifest（单一真源：哪些文件会被生成）──────────────────────────── */
if (!existsSync(MANIFEST)) {
  console.error(`[scaffold] ❌ 找不到清单：${MANIFEST}（本脚本必须在技能目录内运行）`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8').replace(/^\uFEFF/, ''));
const paths = manifest.files;
if (!Array.isArray(paths) || paths.length === 0) {
  console.error('[scaffold] ❌ manifest 里没有 files 数组，或为空');
  process.exit(2);
}

/* ── 路径安全：只允许相对路径，禁止绝对路径 /  ..  / Windows 盘符 ──────── */
const unsafe = paths.filter((item) => {
  if (typeof item !== 'string' || item.trim() === '') return true;
  if (/^[a-zA-Z]:/.test(item) || item.startsWith('/') || item.startsWith('\\')) return true;
  const segments = normalize(item).split(/[\\/]+/);
  return segments.includes('..') || segments.includes('');
});
if (unsafe.length) {
  console.error(`[scaffold] ❌ manifest 含不安全路径（不允许绝对路径 / ..）：\n  · ${unsafe.join('\n  · ')}`);
  process.exit(2);
}

const vars = { __NAME__: NAME, __TITLE__: TITLE };
const render = (text) => text.replace(/__(?:NAME|TITLE)__/g, (token) => vars[token] ?? token);

/* 先全部读进内存：任何缺失都在写盘**之前**暴露（避免生成一半的工程） */
const rendered = new Map();
const missing = [];
const unknownTokens = [];
for (const rel of paths) {
  const sourceFile = join(TPL_ROOT, rel);
  if (!existsSync(sourceFile)) {
    missing.push(rel);
    continue;
  }
  const text = render(readFileSync(sourceFile, 'utf8'));
  const leftover = text.match(/__[A-Z][A-Z0-9_]*__/g);
  if (leftover) unknownTokens.push(`${rel}: ${[...new Set(leftover)].join(', ')}`);
  rendered.set(render(rel), text);
}
if (missing.length) {
  console.error(`[scaffold] ❌ 模板缺失 ${missing.length} 个（manifest 与实际文件不一致）：\n  · ${missing.join('\n  · ')}`);
  process.exit(2);
}
if (unknownTokens.length) {
  console.error(`[scaffold] ❌ 模板里还有未知占位符（只支持 __NAME__ / __TITLE__）：\n  · ${unknownTokens.join('\n  · ')}`);
  process.exit(2);
}

/* ── --dry：只打印清单，不写盘 ────────────────────────────────────────── */
if (DRY) {
  console.log(`\n[dry] 将生成 ${rendered.size} 个文件到 ${DIR}`);
  console.log(`[dry] 变量：__NAME__ → ${NAME}　__TITLE__ → ${TITLE}\n`);
  for (const rel of [...rendered.keys()].sort()) {
    console.log(`  ${rel}${existsSync(join(DIR, rel)) ? '   （已存在，将被跳过）' : ''}`);
  }
  console.log('\n[dry] 未写入任何文件。去掉 --dry 才会真正落地。\n');
  process.exit(0);
}

/* ── 落地：默认不覆盖（跳过并提示）─────────────────────────────────────── */
const written = [];
const skipped = [];
for (const [rel, content] of rendered) {
  const full = join(DIR, rel);
  if (existsSync(full) && !FORCE) {
    skipped.push(rel);
    continue;
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  written.push(rel);
}

console.log(`\n[scaffold] ✅ 写入 ${written.length} 个文件到 ${DIR}`);
if (skipped.length) {
  console.log(`[scaffold] ⏭ 跳过 ${skipped.length} 个已存在文件（默认不覆盖；--force 才覆盖）`);
  for (const rel of skipped) console.log(`   跳过 ${rel}`);
}

const tree = (dir, depth, prefix = '') => {
  if (depth > 2) return;
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    console.log(`${prefix}${entry.isDirectory() ? '[dir] ' : ''}${entry.name}`);
    if (entry.isDirectory()) tree(join(dir, entry.name), depth + 1, `${prefix}  `);
  }
};
console.log('\n[scaffold] 目录（两层）：');
tree(DIR, 1);

console.log('\n[scaffold] 下一步（按顺序，别跳步）：');
console.log(`  1) cd ${relative(process.cwd(), DIR) || '.'}`);
console.log('  2) pnpm install                     # 生成的 pnpm-lock.yaml 必须提交');
console.log('  3) pnpm run typecheck               # 必须先绿：类型错误会掩盖一切');
console.log('  4) pnpm run lint                    # 0 warning（--max-warnings=0）');
console.log('  5) pnpm run test                    # Vitest + jsdom');
console.log('  6) pnpm run check                   # 类型 → lint → 分层 → 测试 → 构建 → 体积 → 门禁 → 自证');
console.log('  7) pnpm run dev                     # http://127.0.0.1:5173（默认 mock，无需后端）');
console.log('\n  演示账号（mock 模式）：admin/admin123（全量）· operator/operator123（只读）· viewer/viewer123（无业务权限）');
console.log('  接真后端：.env.development 里 VITE_USE_MOCK=false，并在 vite.config.ts 的 proxy 指向后端端口（默认 8088）。');
console.log('  详细步骤与小节见技能包 RUNBOOK.md；依赖与版本见 DEPENDENCIES.md。\n');
