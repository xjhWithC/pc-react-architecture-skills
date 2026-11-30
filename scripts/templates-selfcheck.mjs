#!/usr/bin/env node
/**
 * scripts/templates-selfcheck.mjs — 模板包自洽检查（技能包级，不依赖生成工程）
 *
 * 检查：
 *   1. templates/_manifest.json 存在且结构合法；
 *   2. manifest 的每一项在 templates/ 下真实存在（生成的工程不会是"缺文件"的）；
 *   3. templates/ 下没有 manifest 之外的孤儿模板（防止加了文件忘了登记）；
 *   4. manifest 路径安全：只允许相对路径，禁止绝对路径 / 盘符 / ..；
 *   5. 占位符只允许 __NAME__ / __TITLE__（防止生成出带残留占位符的工程）；
 *   6. 关键生成物必须在清单里（防止有人"优化"掉必需文件）。
 *
 * 用法：node scripts/templates-selfcheck.mjs [--json]
 * 退出码：0=通过 1=问题
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, normalize, relative, resolve } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TPL_ROOT = resolve(HERE, '..', 'templates');
const MANIFEST = join(TPL_ROOT, '_manifest.json');
const JSON_OUT = process.argv.includes('--json');
const ALLOWED_PLACEHOLDERS = new Set(['__NAME__', '__TITLE__']);

/** 关键生成物：缺了它，生成出来的工程就跑不起来 / 门禁不全 */
const CRITICAL_FILES = [
  'package.json',
  'index.html',
  'tsconfig.json',
  'vite.config.ts',
  'vitest.config.ts',
  'eslint.config.js',
  '.dependency-cruiser.cjs',
  'src/main.tsx',
  'src/App.tsx',
  'src/router/routes.tsx',
  'src/layouts/AppShell.tsx',
  'src/stores/session.ts',
  'src/theme/tokens.css',
  'src/api/http.ts',
  'src/mocks/handlers.ts',
  'public/mockServiceWorker.js',
  'tests/unit/money.test.ts',
  'tests/component/ExampleListPage.test.tsx',
  'tests/e2e/smoke.spec.ts',
  'scripts/gates/check_all.mjs',
  'scripts/gates/selftest.mjs',
];

const problems = [];

if (!existsSync(TPL_ROOT)) {
  console.error(`[selfcheck] ❌ 找不到模板目录：${TPL_ROOT}`);
  process.exit(1);
}
if (!existsSync(MANIFEST)) {
  console.error(`[selfcheck] ❌ 缺少清单：${MANIFEST}`);
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(MANIFEST, 'utf8').replace(/^\uFEFF/, ''));
} catch (error) {
  console.error(`[selfcheck] ❌ manifest 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const files = manifest.files;
if (!Array.isArray(files) || files.length === 0) {
  console.error('[selfcheck] ❌ manifest.files 缺失或为空');
  process.exit(1);
}

const seen = new Set();
for (const rel of files) {
  if (typeof rel !== 'string' || rel.trim() === '') {
    problems.push(`清单项不是非空字符串：${JSON.stringify(rel)}`);
    continue;
  }
  if (seen.has(rel)) problems.push(`清单重复项：${rel}`);
  seen.add(rel);

  /* 路径安全 */
  if (/^[a-zA-Z]:/.test(rel) || rel.startsWith('/') || rel.startsWith('\\')) {
    problems.push(`绝对路径不允许：${rel}`);
    continue;
  }
  const segments = normalize(rel).split(/[\\/]+/);
  if (segments.includes('..')) problems.push(`路径不允许包含 ..：${rel}`);

  /* 模板存在 */
  const full = join(TPL_ROOT, rel);
  if (!existsSync(full)) {
    problems.push(`manifest 登记了、但 templates 下不存在：${rel}`);
    continue;
  }

  /* 占位符白名单 */
  const text = readFileSync(full, 'utf8');
  for (const match of text.matchAll(/__[A-Z][A-Z0-9_]*__/g)) {
    if (!ALLOWED_PLACEHOLDERS.has(match[0])) problems.push(`未知占位符 ${match[0]}（${rel}）`);
  }
}

/* 孤儿模板：templates/ 下除 _manifest.json 外都必须在清单里 */
function walk(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(relative(TPL_ROOT, full).split('\\').join('/'));
  }
  return acc;
}
for (const rel of walk(TPL_ROOT)) {
  if (rel === '_manifest.json') continue;
  if (!seen.has(rel)) problems.push(`孤儿模板（未登记进 manifest，生成时会被忽略）：${rel}`);
}

/* 关键生成物齐全 */
for (const rel of CRITICAL_FILES) {
  if (!seen.has(rel)) problems.push(`关键生成物未登记：${rel}`);
}

/* 占位符确实被用到（否则 --name / --title 参数是摆设） */
const packageJson = existsSync(join(TPL_ROOT, 'package.json')) ? readFileSync(join(TPL_ROOT, 'package.json'), 'utf8') : '';
const indexHtml = existsSync(join(TPL_ROOT, 'index.html')) ? readFileSync(join(TPL_ROOT, 'index.html'), 'utf8') : '';
if (!packageJson.includes('__NAME__')) problems.push('templates/package.json 没有使用 __NAME__ 占位符');
if (!indexHtml.includes('__TITLE__')) problems.push('templates/index.html 没有使用 __TITLE__ 占位符');

const result = {
  ok: problems.length === 0,
  templateRoot: TPL_ROOT,
  manifestFiles: files.length,
  templateFiles: walk(TPL_ROOT).length - 1,
  critical: CRITICAL_FILES.length,
  problems,
};

if (JSON_OUT) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(problems.length ? 1 : 0);
}

console.log(`\n模板包自洽检查 · ${TPL_ROOT}`);
console.log(`  manifest 登记 ${result.manifestFiles} 个 / 模板实际 ${result.templateFiles} 个 / 关键生成物 ${result.critical} 项`);
if (problems.length) {
  console.error(`\n❌ ${problems.length} 个问题：`);
  for (const problem of problems) console.error(`  · ${problem}`);
  console.error('\n修法：改 manifest / 改模板，不要改这个脚本把检查绕过去。\n');
  process.exit(1);
}
console.log('\n✅ 模板包自洽：清单与文件一一对应、路径安全、占位符白名单、关键生成物齐全\n');
