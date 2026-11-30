#!/usr/bin/env node
/**
 * selftest.mjs — 判据自证（门禁自己也要被门禁测）
 *
 * 为什么必须有它：一条"永远通过"的门禁看起来和真门禁一模一样，直到出事那天。
 * 尤其在 AI 参与改代码的场景里，"为了让检查通过而改检查"是最省力的作弊路径。
 *
 * 做法：给每条门禁两组夹具——
 *   阴性对照（clean）：拿当前工程做底（必须 exit 0，否则门禁在误伤，团队会把它关掉）；
 *   阳性对照（dirty）：在副本里注入一类真实事故（必须 exit 1，且报出预期规则号）。
 * 另加：空目录必须 exit 2（"扫到 0 个文件"绝不许当成通过）；缺 dist 时体积门禁必须"跳过但提示"。
 *
 * 用法：node scripts/gates/selftest.mjs [--json]
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATES = dirname(fileURLToPath(import.meta.url));
const PROJECT = dirname(dirname(GATES));
const TMP = mkdtempSync(join(os.tmpdir(), 'pc-react-gates-selftest-'));
const JSON_OUT = process.argv.includes('--json');
const SKIP = /(?:node_modules|dist|\.git|coverage|playwright-report|test-results|\.vite)(?:[\\/]|$)/;

function copyProject(name) {
  const root = join(TMP, name);
  cpSync(PROJECT, root, { recursive: true, filter: (source) => !SKIP.test(source) });
  return root;
}

function writeFile(root, rel, content) {
  const full = join(root, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
}

function runGate(gate, root) {
  try {
    const stdout = execFileSync(process.execPath, [join(GATES, gate), '--root', root], {
      encoding: 'utf8',
      timeout: 30_000,
      // 显式 pipe stderr：夹具的"故意报错"不能污染自证输出
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out: stdout };
  } catch (error) {
    return {
      code: typeof error.status === 'number' ? error.status : 1,
      out: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    };
  }
}

/* ── 夹具构造 ───────────────────────────────────────────────────────────── */

const cases = [];

/* 1. token 红线：干净工程通过；页面写裸 hex 必须 T1 */
{
  const clean = copyProject('tokens-clean');
  const dirty = copyProject('tokens-dirty');
  writeFile(
    dirty,
    'src/features/example/pages/BadColorPage.tsx',
    "export default function BadColorPage() {\n  return <div style={{ color: '#ff0000' }}>bad</div>;\n}\n",
  );
  cases.push({ gate: 'check_tokens.mjs', title: 'token 红线', clean, dirty, expect: 'T1' });
}

/* 2. 路由与权限：缺 handle.perm 必须 R3 */
{
  const clean = copyProject('routes-clean');
  const dirty = copyProject('routes-dirty');
  writeFile(
    dirty,
    'src/router/routes.tsx',
    `import { lazy } from 'react';
import { PERMS } from '@/api/permissions';

const DemoPage = lazy(() => import('@/features/example/pages/ExampleListPage'));

export const publicRoutes = [
  { path: '/login', handle: { title: '登录' }, public: true },
];

export const appRoutes = [
  { path: '/demo', handle: { title: '演示', perm: PERMS.exampleRead }, Component: DemoPage },
  { path: '/demo/new', handle: { title: '没有权限闸门的新建页' }, Component: DemoPage },
];

export const fallbackRoute = { path: '*', handle: { title: '页面不存在' }, public: true };
`,
  );
  cases.push({ gate: 'check_routes.mjs', title: '路由与权限', clean, dirty, expect: 'R3' });
}

/* 3. 结构红线：页面文件超 400 行必须 S2 */
{
  const clean = copyProject('structure-clean');
  const dirty = copyProject('structure-dirty');
  const page = 'src/features/example/pages/ExampleListPage.tsx';
  const original = readFileSync(join(dirty, page), 'utf8');
  writeFile(dirty, page, `${original}\n${Array.from({ length: 450 }, (_, index) => `// padding ${index}`).join('\n')}\n`);
  cases.push({ gate: 'check_structure.mjs', title: '结构红线', clean, dirty, expect: 'S2' });
}

/* 4. 依赖名单：package.json 引入 moment 必须 D1 */
{
  const clean = copyProject('deps-clean');
  const dirty = copyProject('deps-dirty');
  const pkg = JSON.parse(readFileSync(join(dirty, 'package.json'), 'utf8'));
  pkg.dependencies = { ...pkg.dependencies, moment: '2.30.1' };
  writeFile(dirty, 'package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  cases.push({ gate: 'check_deps.mjs', title: '依赖名单', clean, dirty, expect: 'D1' });
}

/* 5. 体积预算：小产物通过；超 250KB gzip 必须 B1 */
{
  const clean = copyProject('size-clean');
  writeFile(clean, 'dist/index.html', '<script type="module" crossorigin src="/assets/index-abc.js"></script>');
  writeFile(clean, 'dist/assets/index-abc.js', 'console.log("small");\n'.repeat(40));
  const dirty = copyProject('size-dirty');
  writeFile(dirty, 'dist/index.html', '<script type="module" crossorigin src="/assets/index-big.js"></script>');
  mkdirSync(join(dirty, 'dist/assets'), { recursive: true });
  // 随机字节不可压缩：确保 gzip 后确实超过 250KB 预算（不是被压缩"压过去"）
  writeFileSync(join(dirty, 'dist/assets/index-big.js'), randomBytes(300 * 1024));
  cases.push({ gate: 'check_size.mjs', title: '首屏体积', clean, dirty, expect: 'B1' });
}

/* ── 执行 ──────────────────────────────────────────────────────────────── */

const results = [];
let failures = 0;

for (const testCase of cases) {
  const clean = runGate(testCase.gate, testCase.clean);
  const dirty = runGate(testCase.gate, testCase.dirty);
  const cleanOk = clean.code === 0;
  const dirtyOk = dirty.code === 1;
  const reported = dirty.out.includes(testCase.expect);
  if (!cleanOk || !dirtyOk || !reported) failures += 1;
  results.push({
    gate: testCase.gate,
    title: testCase.title,
    cleanOk,
    dirtyOk,
    reported,
    expect: testCase.expect,
    cleanOut: clean.out.split('\n').filter(Boolean).slice(0, 2).join(' | '),
    dirtyOut: dirty.out.split('\n').filter(Boolean).slice(0, 3).join(' | '),
  });
}

/* 空目录必须 exit 2：防"扫到 0 个文件 = 通过" */
const emptyRoot = join(TMP, 'empty');
writeFile(emptyRoot, 'docs/readme.txt', 'no src here\n');
const emptyChecks = ['check_tokens.mjs', 'check_routes.mjs', 'check_structure.mjs', 'check_deps.mjs'].map((gate) => {
  const result = runGate(gate, emptyRoot);
  const ok = result.code === 2;
  if (!ok) failures += 1;
  return { gate, code: result.code, ok };
});

/* 没有 dist 时体积门禁必须"跳过并提示"（exit 0），不能沉默 */
const noDist = copyProject('size-nodist');
const noDistResult = runGate('check_size.mjs', noDist);
const noDistOk = noDistResult.code === 0 && /跳过/.test(noDistResult.out);
if (!noDistOk) failures += 1;

rmSync(TMP, { recursive: true, force: true });

if (JSON_OUT) {
  console.log(JSON.stringify({ results, emptyChecks, noDistOk, failures }, null, 2));
  process.exit(failures ? 1 : 0);
}

console.log('\n判据自证（每条门禁都要能被"写坏"弄红，也要能对"干净工程"放行）\n');
for (const result of results) {
  const ok = result.cleanOk && result.dirtyOk && result.reported;
  console.log(
    `${ok ? '✅' : '❌'} ${result.title.padEnd(10)} 阴性(应绿)=${result.cleanOk ? '绿' : '红'}  阳性(应红)=${
      result.dirtyOk ? '红' : '绿'
    }${result.reported ? '' : `  未报出 ${result.expect}`}`,
  );
  if (!result.cleanOk && result.cleanOut) console.log(`   ⚠ 阴性被误伤：${result.cleanOut}`);
  if (result.dirtyOk && !result.reported) console.log(`   ⚠ 阳性输出未含 ${result.expect}；实际：${result.dirtyOut}`);
}

console.log('\n空目录（扫到 0 个文件）必须 exit 2，不能当通过：');
for (const check of emptyChecks) {
  console.log(`  ${check.ok ? '✅' : '❌'} ${check.gate.padEnd(24)} 退出码 ${check.code}`);
}
console.log(`\n无 dist 时体积门禁必须跳过并提示（exit 0）：${noDistOk ? '✅' : '❌'}`);

if (failures) {
  console.error(`\n❌ 判据自证失败：${failures} 项不符合预期。`);
  console.error('   最常见原因：门禁被改宽了（永远绿），或规则号被删了（报不出预期）。');
  console.error('   修门禁，不要修夹具 —— 夹具是"故意写坏的代码"，它必须红。\n');
  process.exit(1);
}

console.log(`\n✅ 判据自证通过：${cases.length} 条门禁各有阴性/阳性对照，空目录不被误判为通过，缺产物不静默当通过`);
console.log('   这说明这些门禁**有能力变红**，不是摆设。\n');
