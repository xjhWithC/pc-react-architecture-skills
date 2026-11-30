#!/usr/bin/env node
/**
 * check_size.mjs — 首屏 JS 体积预算（B1/B2）
 *
 * 口径（诚实说明边界）：
 *   · 只看 dist/index.html 的**静态入口图**：<script src> + <link rel="modulepreload"> 的本地 .js；
 *   · gzip 后合计 ≤ 250KB（B1）；
 *   · 路由级 lazy 的动态 chunk 不在静态图里 —— 那正是要求页面 lazy 的原因；
 *   · 没有 dist 时**跳过并提示**（exit 0，但明确说"不算通过"）；dist 异常（有目录却没入口）exit 2。
 *
 * 用法：node scripts/gates/check_size.mjs [--root <项目根>] [--json]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const index = argv.indexOf(flag);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const DIST = join(ROOT, 'dist');
const INDEX_HTML = join(DIST, 'index.html');
const JSON_OUT = has('--json');
const BUDGET_KB = 250;

if (!existsSync(DIST)) {
  if (JSON_OUT) {
    console.log(JSON.stringify({ skipped: true, reason: '没有 dist（先 pnpm build）', budgetKB: BUDGET_KB }, null, 2));
  } else {
    console.log('\n[size] ⏭ 还没有 dist —— 先 `pnpm build`（本次跳过，**不算通过**）\n');
  }
  process.exit(0);
}

if (!existsSync(INDEX_HTML)) {
  console.error('[size] ❌ [B2] dist 存在但没有 index.html —— 产物异常，不能当通过');
  process.exit(2);
}

const html = readFileSync(INDEX_HTML, 'utf8');
const entryFiles = new Set();
for (const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)) entryFiles.add(match[1]);
for (const match of html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+\.js)"/g)) entryFiles.add(match[1]);
/* rel/href 顺序反过来写的情况也兜一下 */
for (const match of html.matchAll(/<link\b[^>]*\bhref="([^"]+\.js)"[^>]*\brel="modulepreload"/g)) entryFiles.add(match[1]);

const toLocal = (url) => {
  const clean = url.split('?')[0].replace(/^\/+/, '');
  return join(DIST, clean);
};

const entries = [];
const missing = [];
for (const url of entryFiles) {
  const file = toLocal(url);
  if (!existsSync(file)) {
    missing.push(url);
    continue;
  }
  const raw = readFileSync(file);
  entries.push({
    file: relative(ROOT, file).split('\\').join('/'),
    rawKB: raw.length / 1024,
    gzipKB: gzipSync(raw).length / 1024,
  });
}

if (entries.length === 0) {
  console.error('[size] ❌ [B2] index.html 里没有可统计的入口 JS —— 构建产物结构变了，门禁需要同步（不能当通过）');
  process.exit(2);
}
if (missing.length) {
  console.error(`[size] ❌ [B2] index.html 引用了不存在的文件：${missing.join(', ')}`);
  process.exit(2);
}

const totalGzipKB = entries.reduce((sum, item) => sum + item.gzipKB, 0);
const totalRawKB = entries.reduce((sum, item) => sum + item.rawKB, 0);
const over = totalGzipKB > BUDGET_KB;

if (JSON_OUT) {
  console.log(JSON.stringify({ budgetKB: BUDGET_KB, totalGzipKB, totalRawKB, over, entries }, null, 2));
  process.exit(over ? 1 : 0);
}

console.log(`\n首屏 JS（dist/index.html 静态入口图）· ${entries.length} 个文件`);
for (const item of entries.sort((left, right) => right.gzipKB - left.gzipKB)) {
  console.log(`  ${item.gzipKB.toFixed(1).padStart(7)} KB gzip   ${item.file}`);
}
console.log(`  ${'─'.repeat(7)}`);
console.log(`  ${totalGzipKB.toFixed(1).padStart(7)} KB gzip  合计（原始 ${(totalRawKB / 1024).toFixed(2)} MB，预算 ${BUDGET_KB} KB）`);

if (over) {
  console.error(`\n❌ [B1] 首屏 JS 超预算 ${(totalGzipKB - BUDGET_KB).toFixed(1)} KB。处置顺序（别先抬预算）：`);
  console.error('   ① 非首屏页面是否路由级 lazy；② 重型依赖（图表/编辑器/导出）改事件触发动态 import；');
  console.error('   ③ 首屏是否同步引入了非必要组件（登录页不要引外壳的库）；④ 确认必要后才调 BUDGET_KB 并写明原因。\n');
  process.exit(1);
}

console.log(`\n✅ 首屏 JS 在预算内（${(BUDGET_KB - totalGzipKB).toFixed(1)} KB 余量）\n`);
