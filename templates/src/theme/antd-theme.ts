/**
 * AntD 5 主题装配（L3 组件 token）。
 * 关键事实（与 Element Plus 不同，别写反）：
 *   - 暗色是 `theme.darkAlgorithm`，**不是** html.dark 类；但 html[data-theme] 仍要设，用于我们自己的 CSS 变量；
 *   - AntD 5 用 cssinjs，theme 对象变化会重算样式：调用方必须 useMemo（App.tsx 已做）；
 *   - **seed token 必须是真实色值**：AntD 会用 colorPrimary 派生 colorPrimaryBg / hover / active，
 *     直接写 `var(--color-primary)` 无法参与颜色派生，主按钮、Alert、Menu 选中背景会退化成黑/灰。
 *     这里在运行时从 L2 CSS 变量解析成真实色值，既保留 token 单一来源，又满足 AntD 的颜色算法。
 */
import { theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';
export type DensityMode = 'default' | 'compact';

const FALLBACK_COLOR = 'transparent';

/**
 * 读取 L2 语义变量的**计算值**（不是 var() 字符串）。
 * 调用前必须先把 html[data-theme] 设成当前模式，否则暗色语义色会读到上一套。
 */
function readCssColor(name: string): string {
  if (typeof document === 'undefined') return FALLBACK_COLOR;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || FALLBACK_COLOR;
}

export function buildTheme(mode: ThemeMode, density: DensityMode): ThemeConfig {
  // 纯函数：不再写 document.documentElement.dataset.theme。
  // 属性由调用方在 useLayoutEffect 里先落好（见 App.tsx），这里只读当前已生效的语义色。
  // 写在这里会变成渲染期 DOM 副作用（违反 R14），并发渲染下会读到不匹配的模式。
  const surface = readCssColor('--color-surface');
  const background = readCssColor('--color-bg');

  const token: ThemeConfig['token'] = {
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
  };

  const modeAlgorithm = mode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm;
  return {
    algorithm: density === 'compact' ? [modeAlgorithm, antdTheme.compactAlgorithm] : [modeAlgorithm],
    token,
    components: {
      Layout: {
        headerHeight: 56,
        headerPadding: '0 16px',
        siderBg: surface,
        bodyBg: background,
      },
      Menu: {
        itemHeight: 40,
        iconSize: 16,
        itemBg: 'transparent',
      },
      Table: {
        headerBg: surface,
        cellPaddingBlock: density === 'compact' ? 8 : 12,
      },
    },
  };
}
