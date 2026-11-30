#!/usr/bin/env node
/**
 * check_deps.mjs — 依赖名单红线（D1–D3）
 *
 * D1 package.json 出现禁止依赖（moment / redux / 第二套 UI 库 …）
 * D2 src 里直接 import 了禁止包（禁止依赖可能以"临时用一下"的形式混进来）
 * D3 必需运行时依赖缺失（骨架的核心依赖被删 = 后面的门禁都在骗人）
 *
 * 为什么禁止这些包：moment（体积+停维护）、redux（服务端状态/全局状态都有更轻的解）、
 * 第二套 UI 库（组件风格与主题切面直接打架）、lodash（ES 原生 + 现有工具够用）。
 *
 * 用法：node scripts/gates/check_deps.mjs [--root <项目根>] [--json]
 * 退出码：0=通过 1=违规 2=缺少 package.json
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
const PKG = join(ROOT, 'package.json');
const JSON_OUT = has('--json');

if (!existsSync(PKG)) {
  console.error(`[deps] ❌ 找不到 ${PKG}（--root 指错了？）—— 门禁不能当通过`);
  process.exit(2);
}

const BANNED = {
  moment: '用 dayjs（体积与维护状态）',
  'moment-timezone': '用 dayjs + timezone 插件',
  redux: '服务端状态用 TanStack Query，全局 UI 状态用 Zustand',
  'react-redux': '本架构不用 Redux（见 references/decisions.md）',
  '@reduxjs/toolkit': '本架构不用 Redux（见 references/decisions.md）',
  mobx: '状态用 Zustand + Query',
  'mobx-react-lite': '状态用 Zustand + Query',
  'styled-components': '样式用 token + CSS 变量 + AntD cssinjs',
  '@emotion/styled': '样式用 token + CSS 变量 + AntD cssinjs',
  jquery: 'React 里不需要 jQuery',
  lodash: 'ES 原生 + 现有 utils 已覆盖',
  rxjs: '事件流交给 TanStack Query / 原生 API',
  'antd-mobile': 'PC 中后台只用 AntD 5，不引入移动端组件库',
  vant: 'PC 中后台只用 AntD 5',
  'element-plus': 'PC 中后台只用 AntD 5',
  vue: 'React 工程不引入 Vue',
};

/* 路由依赖二选一：RR6 是 react-router-dom，RR7 起并入 react-router（见 pitfalls §I）。
   写死其中一个会把另一条线的工程误判成"缺依赖"。 */
const REQUIRED_DEPS = ['react', 'react-dom', '@tanstack/react-query', 'zustand', 'antd', 'axios', 'dayjs'];
const ROUTER_ALTERNATIVES = ['react-router-dom', 'react-router'];

const pkg = JSON.parse(readFileSync(PKG, 'utf8').replace(/^\uFEFF/, ''));
const declared = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
const violations = [];
const at = (file, id, message) => violations.push({ file, line: 1, id, message });

/* D1 */
for (const name of Object.keys(declared)) {
  if (BANNED[name]) at('package.json', 'D1', `禁止依赖 ${name}：${BANNED[name]}`);
}

/* D3 */
for (const name of REQUIRED_DEPS) {
  if (!declared[name]) at('package.json', 'D3', `缺少必需运行时依赖 ${name}`);
}
if (!ROUTER_ALTERNATIVES.some((name) => declared[name])) {
  at('package.json', 'D3',
    `缺少路由依赖：需要 ${ROUTER_ALTERNATIVES.join(' 或 ')}（RR6 用 react-router-dom，RR7 起并入 react-router）`);
}

/* D2 */
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);
const EXTENSIONS = ['.ts', '.tsx'];
const bannedNames = Object.keys(BANNED);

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

const files = walk(SRC);
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const name of bannedNames) {
      const pattern = new RegExp(`(?:from|import)\\s*\\(?\\s*['"]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/[^'"]*)?['"]`);
      if (pattern.test(line)) {
        violations.push({
          file: relative(ROOT, file).split('\\').join('/'),
          line: index + 1,
          id: 'D2',
          message: `直接 import 了禁止包 ${name}：${BANNED[name]}`,
        });
      }
    }
  });
}

const RULES = { D1: 'package.json 禁止依赖', D2: 'src 直接 import 禁止包', D3: '必需依赖缺失' };

if (JSON_OUT) {
  console.log(JSON.stringify({ declared: Object.keys(declared).length, scanned: files.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 依赖名单：${violations.length} 处违规（声明 ${Object.keys(declared).length} 个包 / 扫描 ${files.length} 个文件）\n`);
  for (const item of violations) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  console.error('\n加依赖前先回答：只服务 PC？版本能锁？失败模式？现有依赖 + 50 行能否覆盖？\n');
  process.exit(1);
}

console.log(`\n✅ 依赖名单通过（${Object.keys(declared).length} 个包，无禁止依赖；必需依赖齐全）\n`);
