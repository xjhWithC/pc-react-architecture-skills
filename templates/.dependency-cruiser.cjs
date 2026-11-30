/**
 * dependency-cruiser：把"六层依赖方向"变成机器判据（`pnpm depcruise` / `pnpm check`）。
 * 三条规则对应 references/architecture.md §5：
 *   1. no-upward      基础层（api / theme / shared/utils）不许 import 上层；
 *   2. no-cross-feature  features/a 不许直接 import features/b 的内部文件（跨域只能走路由跳转）；
 *   3. no-page-to-page 页面之间不许互相 import（参数走 URL，不传组件）。
 * 下层 import 上层会让"这一层能不能单独测"永久失效，所以用 severity: error 而不是 warn。
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'no-upward',
      comment: '基础层（api/theme/shared-utils）不得依赖上层（features/layouts/router/stores/shared-hooks）',
      severity: 'error',
      from: { path: '^src/(api|theme|shared/utils)/' },
      to: { path: '^src/(features|layouts|router|stores|shared/(components|hooks))/' },
    },
    {
      name: 'no-cross-feature',
      comment: '禁止跨 feature 直接 import；复用到 shared/，跨域跳转走 react-router navigate',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/(?!$1)', pathNot: '^src/features/[^/]+/index\\.ts$' },
    },
    {
      name: 'no-page-to-page',
      comment: '页面之间不得互相 import（会绕开懒加载与路由权限闸门）',
      severity: 'error',
      from: { path: '^src/features/[^/]+/pages/' },
      to: { path: '^src/features/[^/]+/pages/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    reporterOptions: {
      dot: { collapsePattern: 'node_modules/[^/]+' },
    },
  },
};
