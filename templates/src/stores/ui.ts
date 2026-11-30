import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { DensityMode, ThemeMode } from '@/theme/antd-theme';

type UiState = {
  /** 亮/暗：同时改 AntD algorithm 与 html[data-theme] */
  theme: ThemeMode;
  /** 密度：default / compact（compactAlgorithm） */
  density: DensityMode;
  /** 侧栏折叠：展开 232px / 折叠 64px */
  siderCollapsed: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setDensity: (density: DensityMode) => void;
  toggleSider: () => void;
};

/** 全局 UI 状态（跨页面、低频变化）：持久化到 localStorage 是允许的（这里没有令牌） */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'light',
      density: 'default',
      siderCollapsed: false,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
      setDensity: (density) => set({ density }),
      toggleSider: () => set((state) => ({ siderCollapsed: !state.siderCollapsed })),
    }),
    { name: '__NAME__:ui' },
  ),
);
