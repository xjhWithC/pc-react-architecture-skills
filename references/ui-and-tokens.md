# token、主题、外壳尺度、可访问性

> 页面取值只能有一个来源。裸色值、裸间距、裸字号是架构债里最贵的一种 —— 它们**不可批量修改**。

## 目录

- 1. token 三层
- 2. 间距与字号刻度
- 3. AntD 5 主题装配（含暗色与密度）
- 4. 外壳四块的尺度契约
- 5. 可访问性（a11y）底线
- 6. 判据与门禁

---

## 1. token 三层

| 层 | 变量 | 谁在用 | 例子 |
|---|---|---|---|
| **L1 原始值** | `--c-blue-600`、`--space-4` | 只有 L2 用 | `--c-blue-600: #1677ff` |
| **L2 语义** | `--color-primary`、`--color-text-secondary`、`--radius-card` | 组件/页面用 | `--color-primary: var(--c-blue-600)` |
| **L3 组件** | AntD `ConfigProvider.theme.token` | AntD 组件内部 | `colorPrimary: readCssColor('--color-primary')`（运行时解析为真实色值） |

**规则**：
- 页面与业务组件**只允许用 L2**；用 L1 视为违规（换主题时 L1 不变，语义变了）；
- 暗色只改 L2（`[data-theme="dark"] { --color-bg: ... }`），不许写两套组件；
- 品牌色只改 L1 一处，全站生效。

```css
/* theme/tokens.css */
:root {
  --c-blue-600: #1677ff;
  --c-slate-900: #0f172a;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px;

  --color-primary: var(--c-blue-600);
  --color-text: var(--c-slate-900);
  --color-text-secondary: #64748b;
  --color-bg: #f5f7fa;
  --color-surface: #ffffff;
  --color-border: #e5e7eb;
  --radius-sm: 4px; --radius-card: 8px;
}
[data-theme="dark"] {
  --color-text: #e5e7eb;
  --color-text-secondary: #94a3b8;
  --color-bg: #0b1020;
  --color-surface: #111827;
  --color-border: #1f2937;
}
```

---

## 2. 间距与字号刻度

**间距只允许 8 的倍数**（4 用于紧凑场景）：

| token | 值 | 用在哪 |
|---|---|---|
| `--space-1` | 4 | 图标与文字间距 |
| `--space-2` | 8 | 字段内间距、标签与输入 |
| `--space-3` | 12 | 卡片内元素间 |
| `--space-4` | 16 | 卡片内边距（紧凑） |
| `--space-6` | 24 | 页面区块间距、卡片内边距（标准） |
| `--space-8` | 32 | 大区块分隔 |

**字号**：12（辅助）/ 14（正文，默认）/ 16（小标题）/ 20（页面标题）/ 24（大标题）。
**行高**：正文 1.6；标题 1.3。**禁止** `font-size: 13px` 这种非刻度值。

---

## 3. AntD 5 主题装配

```tsx
// theme/antd-theme.ts
import { theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';

/**
 * AntD 的 seed token 会参与颜色派生（colorPrimary → colorPrimaryBg / hover / active），
 * 所以这里必须给**真实色值**，不能把 var(--color-primary) 直接塞进 token。
 * 否则主按钮、Alert、Menu 选中背景会退化成黑/灰。
 */
function readCssColor(name: string): string {
  if (typeof document === 'undefined') return 'transparent';
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || 'transparent';
}

export function buildTheme(mode: 'light' | 'dark', density: 'default' | 'compact'): ThemeConfig {
  // 先切模式，getComputedStyle 才能读到当前模式的 L2（暗色/亮色两套）
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = mode;

  const surface = readCssColor('--color-surface');
  const background = readCssColor('--color-bg');
  return {
    algorithm: [
      mode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      density === 'compact' ? antdTheme.compactAlgorithm : antdTheme.defaultAlgorithm,
    ],
    token: {
      colorPrimary: readCssColor('--color-primary'),
      colorInfo: readCssColor('--color-primary'),
      colorError: readCssColor('--color-danger'),
      colorWarning: readCssColor('--color-warning'),
      colorSuccess: readCssColor('--color-success'),
      colorText: readCssColor('--color-text'),
      colorTextSecondary: readCssColor('--color-text-secondary'),
      colorBgLayout: background,
      colorBgContainer: surface,
      colorBorder: readCssColor('--color-border'),
      borderRadius: 6,
      fontSize: 14,
      fontFamily: readCssColor('--font-family-base'),
      controlHeight: 32,
    },
    components: {
      Table: { headerBg: surface, cellPaddingBlock: density === 'compact' ? 8 : 12 },
      Layout: { headerHeight: 56, headerPadding: '0 16px', siderBg: surface, bodyBg: background },
      Menu: { itemHeight: 40, iconSize: 16, itemBg: 'transparent' },
    },
  };
}
```

**关键事实（与 Element Plus 不同）**：
- AntD 5 的暗色是 `theme.darkAlgorithm`，**不是** `html.dark` 类；
- AntD 5 用 cssinjs，样式在运行时注入；`theme` 对象变化会重新计算，**不要每次 render 新建对象**（用 `useMemo`）；
- 需要 `html[data-theme]` 与 algorithm **同时设置**：前者控制你自己的 CSS 变量，后者控制 AntD 组件；
- **AntD seed token 不能写 `var(...)`**：它要用真实色值派生主按钮/Alert/Menu 选中背景。CSS 变量必须在运行时用 `getComputedStyle` 解析后再传给 AntD；否则会出现「主按钮纯黑、Alert 深灰、菜单选中黑底」这类退化色。

**密度的三种实现**（选一，别混）：
1. `compactAlgorithm`（推荐，AntD 内置）；
2. 改 `components.*.cellPaddingBlock` 等组件 token；
3. CSS 变量缩放（不推荐，会破坏对齐）。

---

## 4. 外壳四块的尺度契约

| 区域 | 尺寸 | 说明 |
|---|---|---|
| 侧栏（展开） | 宽 **232px**（含 16px 内边距） | 可折叠到 **64px**（只留图标） |
| 顶栏 | 高 **56px** | 面包屑左、用户/主题右 |
| 标签栏 | 高 **40px** | 可关闭、可横向滚动、右键菜单 |
| 内容区 | `padding: 16px 24px` | 由 `PageContainer` 统一，页面不再设 |
| 内容最大宽 | 不限（表格页铺满） | 表单/详情页建议 `max-width: 960px` 居中 |

**响应式断点**（PC 只做两档）：
- `>= 1280px`：侧栏常驻展开；
- `1024–1280px`：侧栏默认折叠；
- `< 1024px`：显示"建议使用桌面端"提示（不追求移动端体验，见 `MIGRATION-NOTES.md` 的边界说明）。

**折叠态必须保住可用性**：图标 hover 出 tooltip，当前路由高亮不丢。

---

## 5. 可访问性底线（不追求完美，但这 8 条必须有）

1. 所有可点击元素可 `Tab` 到达，焦点可见（不许 `outline: none` 无替代）；
2. 表单 `label` 与输入框关联（AntD `Form.Item` 的 `name` 自动处理，自定义控件要补 `htmlFor`）；
3. 图标按钮必须有 `aria-label` 或 `title`；
4. 颜色不是唯一信息载体（错误态要配文字/图标，不只靠红边）；
5. 正文对比度 ≥ 4.5:1（用 `--color-text-secondary` 时检查一次）；
6. 弹窗打开后焦点进弹窗，关闭后回到触发元素（AntD 默认做了，自定义弹窗要补）；
7. 表格表头 `<th>` 有语义（不要 div 拼表格）；
8. 键盘能完成主流程：登录 → 搜索 → 打开详情。

---

## 6. 判据与门禁

| 判据 | 检查方式 |
|---|---|
| 无裸色值 | `grep -rE "#[0-9a-fA-F]{3,8}\|rgb\(" src --include=*.tsx --include=*.css` 只允许出现在 `theme/tokens.css` |
| 无裸间距 | `grep -rE "margin: ?[0-9]+px\|padding: ?[0-9]+px" src` 只允许出现在 token 文件 |
| 主题可切 | 切暗色后随机抽 3 个页面，无白块、无不可读文字 |
| 密度可切 | 切紧凑后表格行高变化，内容不溢出 |
| 键盘可达 | 只用键盘走完一个列表页的筛选与分页 |

**自证要求**：`check-tokens.mjs` 必须带一个反例（故意写一个 `#fff`）证明它会红。
