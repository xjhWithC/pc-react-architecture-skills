import { expect, test } from '@playwright/test';

/**
 * 唯一一条 smoke：跨页主链路（登录 → 列表 → 深链刷新）。
 * 前置：pnpm exec playwright install chromium（本骨架默认不装浏览器内核）。
 */
test.describe('smoke', () => {
  test('登录后能看到列表，深链刷新不掉线', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('账号').fill('admin');
    await page.getByLabel('密码').fill('admin123');
    await page.getByRole('button', { name: '登录' }).click();

    await expect(page).toHaveURL(/\/example$/);
    await expect(page.getByRole('table')).toBeVisible();

    // 深链刷新：靠 refresh Cookie 静默续期，不闪登录页（部署端要有 history fallback）
    await page.reload();
    await expect(page.getByRole('table')).toBeVisible();
  });
});
