#!/usr/bin/env node
/**
 * check_routes.mjs — 路由与权限一致性（R1–R7）
 *
 * R1 每条路由必须有 handle
 * R2 handle 必须有 title（标签页/面包屑/文档标题唯一来源）
 * R3 每条业务路由必须有 handle.perm（或显式 public: true）
 * R4 handle.perm 引用的权限码必须在 api/permissions.ts 里存在（否则永久 403）
 * R5 兜底路由 * 必须存在，且是文件里最后一条
 * R6 路由引用的懒加载组件文件必须存在
 * R7 path 不得重复
 *
 * 说明：这是静态启发式，字段级真相由 tsc 兜底；它拦的是"编译能过、运行才炸"的写法。
 *
 * 用法：node scripts/gates/check_routes.mjs [--root <项目根>] [--json]
 * 退出码：0=通过 1=违规 2=解析不到（路由写法变了，门禁需要同步）
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const index = argv.indexOf(flag);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const ROUTES_FILE = join(ROOT, 'src/router/routes.tsx');
const PERMS_FILE = join(ROOT, 'src/api/permissions.ts');
const JSON_OUT = has('--json');

for (const file of [ROUTES_FILE, PERMS_FILE]) {
  if (!existsSync(file)) {
    console.error(`[routes] ❌ 缺少必需文件：${file}（--root 指错了？或路由结构被改动）`);
    process.exit(2);
  }
}

const source = readFileSync(ROUTES_FILE, 'utf8');
const permsSource = readFileSync(PERMS_FILE, 'utf8');

const lazyMap = new Map();
for (const match of source.matchAll(/const\s+(\w+)\s*=\s*lazy\(\s*\(\)\s*=>\s*import\(\s*'([^']+)'\s*\)\s*\)/g)) {
  lazyMap.set(match[1], match[2]);
}

const permBlock = /export\s+const\s+PERMS\s*=\s*\{([\s\S]*?)\}\s*as\s+const/.exec(permsSource)?.[1] ?? '';
const permKeys = new Set([...permBlock.matchAll(/(\w+)\s*:/g)].map((match) => match[1]));
if (permKeys.size === 0) {
  console.error('[routes] ❌ 解析不到 PERMS 的 key —— permissions.ts 结构已变更，门禁需要同步（否则空转）');
  process.exit(2);
}

const pathMatches = [...source.matchAll(/path:\s*'([^']*)'/g)];
if (pathMatches.length === 0) {
  console.error('[routes] ❌ 一个 path: 都没解析到 —— routes.tsx 写法已变更，门禁需要同步');
  process.exit(2);
}

const violations = [];
const at = (line, id, message) => violations.push({ file: 'src/router/routes.tsx', line, id, message });
const routeList = [];

pathMatches.forEach((match, index) => {
  const start = match.index;
  const end = index + 1 < pathMatches.length ? pathMatches[index + 1].index : source.length;
  const segment = source.slice(start, end);
  const line = source.slice(0, start).split('\n').length;
  routeList.push({
    path: match[1],
    line,
    segment,
    handleContent: /handle:\s*\{([\s\S]*?)\}/.exec(segment)?.[1] ?? '',
    isPublic: /public:\s*true/.test(segment),
    permKey: /perm:\s*PERMS\.(\w+)/.exec(segment)?.[1] ?? '',
    componentVar: /Component:\s*(\w+)/.exec(segment)?.[1] ?? '',
  });
});

for (const route of routeList) {
  /* R1 */
  if (!route.handleContent) at(route.line, 'R1', `path "${route.path}" 没有 handle：标签/面包屑/标题都会退化`);
  /* R2 */
  if (!/title:\s*'[^']+'/.test(route.handleContent)) {
    at(route.line, 'R2', `path "${route.path}" 的 handle 缺少 title：多标签标题会显示空`);
  }
  /* R3 */
  if (!route.permKey && !route.isPublic) {
    at(route.line, 'R3', `path "${route.path}" 既没有 handle.perm 也没有 public: true：权限闸门缺失`);
  }
  /* R4 */
  if (route.permKey && !permKeys.has(route.permKey)) {
    at(route.line, 'R4', `handle.perm 引用了不存在的权限码 PERMS.${route.permKey}（会导致永久 403）`);
  }
  /* R6 */
  if (route.componentVar) {
    const importPath = lazyMap.get(route.componentVar);
    if (!importPath) {
      at(route.line, 'R6', `Component ${route.componentVar} 没有对应的 lazy(() => import('...')) 声明`);
    } else if (importPath.startsWith('@/')) {
      const file = join(ROOT, 'src', importPath.slice(2));
      if (!existsSync(file) && !existsSync(`${file}.tsx`) && !existsSync(`${file}.ts`)) {
        at(route.line, 'R6', `懒加载组件文件不存在：${importPath}`);
      }
    }
  }
}

/* R7 */
const seen = new Map();
for (const route of routeList) {
  if (seen.has(route.path)) at(route.line, 'R7', `path "${route.path}" 与第 ${seen.get(route.path)} 行重复`);
  else seen.set(route.path, route.line);
}

/* R5 */
const fallbackIndex = routeList.findIndex((route) => route.path === '*');
if (fallbackIndex < 0) {
  at(1, 'R5', "缺少兜底路由 path: '*'（不存在的地址会白屏）");
} else if (fallbackIndex !== routeList.length - 1) {
  at(routeList[fallbackIndex].line, 'R5', `兜底路由不是最后一条（后面还有 ${routeList.length - 1 - fallbackIndex} 条）`);
}

const RULES = {
  R1: '路由缺 handle',
  R2: 'handle 缺 title',
  R3: '缺权限闸门（perm/public）',
  R4: '权限码不存在',
  R5: '兜底路由缺失/不在最后',
  R6: '懒加载组件文件不存在',
  R7: 'path 重复',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ routes: routeList.length, permKeys: [...permKeys], violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 路由与权限：${violations.length} 处违规（解析 ${routeList.length} 条路由）\n`);
  for (const item of violations) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  console.error('\n这些都是"编译通过、运行才炸"的写法，合并前必须拦住。\n');
  process.exit(1);
}

console.log(`\n✅ 路由与权限一致（${routeList.length} 条路由 / ${permKeys.size} 个权限码 / 兜底最后一条）\n`);
