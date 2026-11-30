import { useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * URL 状态同步：分页/筛选/排序这类"刷新应保留、应可分享"的状态必须进 URL。
 * 用法：
 *   const [params, setParams] = useQuerySync({ page: 1, size: 20, keyword: '' });
 *   setParams({ keyword, page: 1 });   // 筛选变化必须重置 page
 * 默认值只取首次渲染（避免调用方传对象字面量导致每次重建）；
 * setParams 用 replace，避免筛选产生大量历史记录（离开页面要能后退，那是路由自己的事）。
 */
export function useQuerySync<T extends Record<string, string | number>>(
  defaults: T,
): readonly [T, (patch: Partial<T>) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultsRef = useRef(defaults);

  const value = useMemo<T>(() => {
    const defaultsRecord: Record<string, string | number> = defaultsRef.current;
    const next: Record<string, string | number> = { ...defaultsRecord };
    for (const key of Object.keys(defaultsRecord)) {
      const raw = searchParams.get(key);
      if (raw === null || raw === '') continue;
      next[key] = typeof defaultsRecord[key] === 'number' ? Number(raw) : raw;
    }
    return next as T;
  }, [searchParams]);

  const setValue = useCallback(
    (patch: Partial<T>) => {
      const merged = { ...value, ...patch };
      const next = new URLSearchParams(searchParams);
      for (const [key, item] of Object.entries(merged)) {
        if (item === '' || item === null || item === undefined) next.delete(key);
        else next.set(key, String(item));
      }
      setSearchParams(next, { replace: true });
    },
    [value, searchParams, setSearchParams],
  );

  return [value, setValue] as const;
}
