import { create } from 'zustand';

import { login as loginApi, logout as logoutApi, fetchMe as fetchMeApi } from '@/features/auth/api';

import { authBridge, refreshAccessToken } from '@/api/http';

export type SessionStatus = 'booting' | 'anonymous' | 'authenticated';

export type SessionUser = {
  id: string;
  name: string;
  username: string;
  roles: string[];
  perms: string[];
};

type SessionState = {
  status: SessionStatus;
  /** accessToken 只在内存：不落 localStorage（XSS 偷不走持久副本），刷新页面靠 Cookie 续期 */
  accessToken: string | null;
  user: SessionUser | null;
  perms: string[];
  /** 应用启动时调用（渲染前）：凭 refreshToken Cookie 静默续期 → 拉 /auth/me */
  bootstrap: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clear: () => void;
};

export const useSessionStore = create<SessionState>()((set) => ({
  status: 'booting',
  accessToken: null,
  user: null,
  perms: [],

  bootstrap: async () => {
    try {
      const token = await refreshAccessToken();
      if (!token) {
        set({ status: 'anonymous' });
        return;
      }
      set({ accessToken: token });
      const me = await fetchMeApi();
      set({ status: 'authenticated', user: me, perms: me.perms });
    } catch {
      set({ status: 'anonymous', accessToken: null, user: null, perms: [] });
    }
  },

  login: async (username, password) => {
    const result = await loginApi({ username, password });
    set({ accessToken: result.accessToken });
    const me = await fetchMeApi();
    set({ status: 'authenticated', user: me, perms: me.perms });
  },

  logout: async () => {
    try {
      await logoutApi();
    } finally {
      set({ status: 'anonymous', accessToken: null, user: null, perms: [] });
    }
  },

  clear: () => {
    set({ status: 'anonymous', accessToken: null, user: null, perms: [] });
  },
}));

/**
 * 令牌桥接线：基础层（api/http）不 import 状态层，由状态层在模块装配时注入实现。
 * 401 单飞刷新成功后：更新内存令牌；刷新失败：清会话 → RequireAuth 跳登录。
 */
authBridge.setTokenReader(() => useSessionStore.getState().accessToken);
authBridge.setTokenRefreshedHandler((token) => useSessionStore.setState({ accessToken: token }));
authBridge.setAuthFailureHandler(() => useSessionStore.getState().clear());
