#!/usr/bin/env node
/**
 * check_structure.mjs — 结构红线（S1–S4）
 *
 * S1 必需文件/目录齐全（缺一个都说明有人改错了地方）
 * S2 页面文件 ≤400 行（超了 = 这一页有 3 件事，先拆再谈复用）
 * S3 禁止按类型平铺的旧结构（src/views、src/pages）
 * S4 页面文件不直连 axios / fetch（请求必须走 @/api/http 与域 api）
 *
 * 用法：node scripts/gates/check_structure.mjs [--root <项目根>] [--json]
 * 退出码：0=通过 1=违规 2=扫不到 src（门禁接错目录，不算通过）
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const index = argv.indexOf(flag);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const SRC = join(ROOT, 'src');
const JSON_OUT = has('--json');

/** 必需文件清单：与模板结构一一对应（新增/删除生成物时同步这里，否则门禁会失真） */
const REQUIRED_FILES = [
  'package.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
  'vitest.config.ts',
  'eslint.config.js',
  '.dependency-cruiser.cjs',
  'playwright.config.ts',
  'index.html',
  'README.md',
  '.env.development',
  '.env.production',
  '.env.example',
  'public/mockServiceWorker.js',
  'src/main.tsx',
  'src/App.tsx',
  'src/vite-env.d.ts',
  'src/router/index.tsx',
  'src/router/routes.tsx',
  'src/router/guards.tsx',
  'src/router/ErrorBoundary.tsx',
  'src/layouts/AppShell.tsx',
  'src/layouts/SideMenu.tsx',
  'src/layouts/TopBar.tsx',
  'src/layouts/TabsBar.tsx',
  'src/stores/ui.ts',
  'src/stores/session.ts',
  'src/stores/tabs.ts',
  'src/theme/tokens.css',
  'src/theme/antd-theme.ts',
  'src/theme/base.css',
  'src/api/http.ts',
  'src/api/endpoints.ts',
  'src/api/errors.ts',
  'src/api/permissions.ts',
  'src/api/types.ts',
  'src/shared/components/PageContainer.tsx',
  'src/shared/components/EmptyState.tsx',
  'src/shared/components/ErrorState.tsx',
  'src/shared/components/Loading.tsx',
  'src/shared/components/Can.tsx',
  'src/shared/hooks/useQuerySync.ts',
  'src/shared/hooks/usePermission.ts',
  'src/shared/hooks/useTableQuery.ts',
  'src/shared/utils/money.ts',
  'src/shared/utils/datetime.ts',
  'src/shared/utils/id.ts',
  'src/features/auth/api.ts',
  'src/features/auth/pages/LoginPage.tsx',
  'src/features/example/api.ts',
  'src/features/example/hooks.ts',
  'src/features/example/types.ts',
  'src/features/example/index.ts',
  'src/features/example/pages/ExampleListPage.tsx',
  'src/features/example/pages/ExampleFormPage.tsx',
  'src/features/common/pages/NotFoundPage.tsx',
  'src/features/common/pages/ForbiddenPage.tsx',
  'src/mocks/browser.ts',
  'src/mocks/handlers.ts',
  'tests/setup.ts',
  'tests/unit/money.test.ts',
  'tests/component/ExampleListPage.test.tsx',
  'tests/e2e/smoke.spec.ts',
  'scripts/gates/check_tokens.mjs',
  'scripts/gates/check_routes.mjs',
  'scripts/gates/check_structure.mjs',
  'scripts/gates/check_deps.mjs',
  'scripts/gates/check_size.mjs',
  'scripts/gates/check_all.mjs',
  'scripts/gates/selftest.mjs',
];

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'playwright-report', 'test-results']);
const PAGE_EXTENSIONS = ['.tsx'];
const MAX_PAGE_LINES = 400;

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (PAGE_EXTENSIONS.some((extension) => full.endsWith(extension))) acc.push(full);
  }
  return acc;
}

const rel = (file) => relative(ROOT, file).split('\\').join('/');
const violations = [];
const at = (file, line, id, message) => violations.push({ file, line, id, message });

if (!existsSync(SRC)) {
  console.error(`[structure] ❌ 找不到 ${join(ROOT, 'src')}（--root 指错了？）—— 门禁不能当通过`);
  process.exit(2);
}
const allFiles = walk(SRC);
if (allFiles.length === 0) {
  console.error('[structure] ❌ src 下没有任何 .tsx 文件 —— 结构被清空或门禁接错，不能当通过');
  process.exit(2);
}

/* S1 必需文件 */
const missing = REQUIRED_FILES.filter((file) => !existsSync(join(ROOT, file)));
for (const file of missing) at(file, 1, 'S1', '缺少必需文件（结构被改动，或生成不完整）');

/* S3 旧结构 */
for (const dir of ['src/views', 'src/pages']) {
  if (existsSync(join(ROOT, dir))) at(`${dir}/`, 1, 'S3', '禁止按类型平铺目录，请按业务域组织 src/features/<域>/pages/');
}

/* S2 / S4 页面文件 */
const pageFiles = allFiles.filter((file) => /(?:^|\/)src\/features\/[^/]+\/pages\//.test(rel(file).replace(/^\/+/, '')));
for (const file of pageFiles) {
  const source = readFileSync(file, 'utf8');
  const lines = source.split(/\r?\n/).length;
  if (lines > MAX_PAGE_LINES) {
    at(rel(file), 1, 'S2', `${lines} 行 > ${MAX_PAGE_LINES}：拆页面壳/区块/域 hook，不要继续堆`);
  }
  if (/from\s+['"]axios['"]/.test(source) || /\bfetch\s*\(/.test(source)) {
    at(rel(file), 1, 'S4', '页面直连 axios/fetch：请求必须走域 api（内部再走 @/api/http）');
  }
  if (!statSync(file).isFile()) at(rel(file), 1, 'S0', '页面路径不是文件？');
}

const RULES = {
  S1: '必需文件缺失',
  S2: '页面文件 > 400 行',
  S3: '按类型平铺的旧目录',
  S4: '页面直连请求库',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ required: REQUIRED_FILES.length, pages: pageFiles.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 结构红线：${violations.length} 处违规（必需文件 ${REQUIRED_FILES.length} 项，页面 ${pageFiles.length} 个）\n`);
  for (const item of violations.slice(0, 30)) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  if (violations.length > 30) console.error(`  …还有 ${violations.length - 30} 处`);
  console.error('');
  process.exit(1);
}

console.log(`\n✅ 结构红线通过（必需文件 ${REQUIRED_FILES.length} 项齐全，页面 ${pageFiles.length} 个均 ≤400 行且不直连请求库）\n`);
