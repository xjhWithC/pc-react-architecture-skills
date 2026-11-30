#!/usr/bin/env node
/**
 * check_all.mjs — 唯一收尾入口（顺序不能倒）
 *
 *   typecheck → lint → depcruise → test → build → 首屏体积 → 静态门禁 → 判据自证
 *
 * 为什么这个顺序：
 *   · 类型最硬：一个类型错误会让后面所有"绿"都无意义，必须最先响；
 *   · 构建放中间：同时验证"能打包"和"产物尺寸"；
 *   · 静态门禁很快，放构建后便于一次看完；
 *   · 判据自证最后：它证明前面那些门禁**有能力变红**，不是摆设。
 *
 * 用法：
 *   pnpm check                                # 全套（需先 pnpm install）
 *   pnpm check:static                         # 只跑静态门禁（无依赖时也可用，但不能当"可合并"证据）
 *   node scripts/gates/check_all.mjs --json   # 机器可读汇总
 *
 * 退出码：0=通过 1=失败 2=用法/环境错误
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const ROOT = process.cwd();
const STATIC_ONLY = has('--static-only');
const JSON_OUT = has('--json');

if (STATIC_ONLY && JSON_OUT) {
  console.error('[check_all] --static-only 与 --json 不能同时用（一个要 heredoc 输出，一个要汇总）');
  process.exit(2);
}

const results = [];
const startedAll = Date.now();

function runStep(name, command, args, options = {}) {
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: JSON_OUT ? 'pipe' : 'inherit',
    shell: options.shell ?? false,
    env: process.env,
  });
  const status = typeof result.status === 'number' ? result.status : 1;
  results.push({ name, status, ms: Date.now() - started, skipped: Boolean(options.skip) });
  return status;
}

function stop(name) {
  console.error(`\n❌ 在「${name}」失败，已停止。先修它，不要跳过去看后面的绿。\n`);
  process.exit(1);
}

const hasNodeModules = existsSync(join(ROOT, 'node_modules'));
if (!hasNodeModules && !STATIC_ONLY) {
  console.error('\n❌ 没有 node_modules：先在工程根执行 `pnpm install`。');
  console.error('   只想跑静态门禁可以 `pnpm check:static`，但它**不能**当作"可合并"的证据。\n');
  process.exit(1);
}

console.log(`\n=== 收尾门禁（${STATIC_ONLY ? '仅静态' : '全套'}）===\n`);

if (!STATIC_ONLY) {
  const dependencySteps = [
    ['类型检查 typecheck', 'pnpm', ['run', 'typecheck']],
    ['ESLint lint', 'pnpm', ['run', 'lint']],
    ['分层 depcruise', 'pnpm', ['run', 'depcruise']],
    ['单元/组件测试 test', 'pnpm', ['run', 'test']],
    ['构建 build', 'pnpm', ['run', 'build']],
  ];
  for (const [name, command, args] of dependencySteps) {
    console.log(`\n── ${name} ──`);
    if (runStep(name, command, args, { shell: process.platform === 'win32' }) !== 0) stop(name);
  }
} else {
  for (const name of ['类型检查 typecheck', 'ESLint lint', '分层 depcruise', '单元/组件测试 test', '构建 build']) {
    results.push({ name, status: null, ms: 0, skipped: true });
  }
}

const staticGates = [
  ['首屏体积 check_size', 'scripts/gates/check_size.mjs'],
  ['token 红线 check_tokens', 'scripts/gates/check_tokens.mjs'],
  ['路由与权限 check_routes', 'scripts/gates/check_routes.mjs'],
  ['结构红线 check_structure', 'scripts/gates/check_structure.mjs'],
  ['依赖名单 check_deps', 'scripts/gates/check_deps.mjs'],
];

for (const [name, script] of staticGates) {
  console.log(`\n── ${name} ──`);
  if (runStep(name, process.execPath, [script]) !== 0) stop(name);
}

console.log('\n── 判据自证 selftest ──');
if (runStep('判据自证 selftest', process.execPath, ['scripts/gates/selftest.mjs']) !== 0) {
  console.error('\n❌ 判据自证失败：门禁可能已经空转，或被改宽到永远通过。\n');
  process.exit(1);
}

const totalMs = Date.now() - startedAll;
const summarize = (item) => ({
  name: item.name,
  result: item.skipped ? 'skipped' : item.status === 0 ? 'pass' : 'fail',
  ms: item.ms,
});

if (JSON_OUT) {
  console.log(JSON.stringify({ staticOnly: STATIC_ONLY, totalMs, steps: results.map(summarize) }, null, 2));
  process.exit(0);
}

console.log('\n=== 汇总 ===');
for (const item of results) {
  const mark = item.skipped ? '⏭ ' : item.status === 0 ? '✅' : '❌';
  console.log(`${mark} ${item.name}${item.skipped ? '（未跑）' : `  ${item.ms} ms`}`);
}
console.log(`\n✅ 全部通过（${(totalMs / 1000).toFixed(1)}s）：类型 + lint + 分层 + 测试 + 构建 + 体积 + 静态门禁 + 自证`);
if (STATIC_ONLY) {
  console.log('⚠️  这是 --static-only：类型检查 / ESLint / depcruise / 单测 / 构建**都没有跑**。');
  console.log('   合并前必须跑一次不带参数的 `pnpm check`。');
}
console.log('');
