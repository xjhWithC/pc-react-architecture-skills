#!/usr/bin/env node
/**
 * check_tokens.mjs — token 红线（T1/T2）
 *
 * 规则：`src/theme/tokens.css` 是**唯一**允许出现裸色值的文件（L1/L2 变量定义处）。
 * 其它任何 .ts/.tsx/.css 里出现 #hex / rgb() / rgba() / hsl() 都算违规。
 * 为什么：裸色值不可批量修改，切暗色时会漏、会白块；主题只能通过 token 换。
 *
 * 用法：node scripts/gates/check_tokens.mjs [--root <项目根>] [--json]
 * 退出码：0=通过 1=违规 2=扫不到（目录接错/空转，比红更危险）
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
const ALLOW_FILE = 'src/theme/tokens.css';
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);
const EXTENSIONS = ['.ts', '.tsx', '.css'];

const METRICS = {
  T1: { pattern: /#[0-9a-fA-F]{3,8}\b/g, label: '裸 hex 色值' },
  T2: { pattern: /\b(?:rgba?|hsla?)\(/g, label: '裸 rgb()/hsl() 色值' },
};

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (EXTENSIONS.some((extension) => full.endsWith(extension))) acc.push(full);
  }
  return acc;
}

const rel = (file) => relative(ROOT, file).split('\\').join('/');
const files = walk(SRC).filter((file) => rel(file) !== ALLOW_FILE);

if (!existsSync(SRC)) {
  console.error(`[tokens] ❌ 找不到 ${SRC}（--root 指错了？）—— 门禁不能当通过`);
  process.exit(2);
}
if (files.length === 0) {
  console.error(`[tokens] ❌ ${SRC} 下没有可扫描的业务文件（只找到 token 文件？）—— 门禁空转，比红更危险`);
  process.exit(2);
}

const violations = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const [id, metric] of Object.entries(METRICS)) {
      metric.pattern.lastIndex = 0;
      if (!metric.pattern.test(line)) continue;
      violations.push({
        file: rel(file),
        line: index + 1,
        id,
        message: `${metric.label}：${line.trim().slice(0, 100)}`,
      });
    }
  });
}

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned: files.length, allowed: ALLOW_FILE, violations }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ token 红线：${violations.length} 处裸色值（扫描 ${files.length} 个文件）\n`);
  for (const item of violations.slice(0, 20)) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  if (violations.length > 20) console.error(`  …还有 ${violations.length - 20} 处`);
  console.error('\n改法：① 在 src/theme/tokens.css 补一个 L2 语义变量；② 页面/组件引用 var(--color-*)；');
  console.error('      ③ 不要为了过门禁把颜色写进注释或拼字符串绕开 —— 那是关掉门禁。\n');
  process.exit(1);
}

console.log(`\n✅ token 红线通过（扫描 ${files.length} 个文件，裸色值只允许出现在 ${ALLOW_FILE}）\n`);
