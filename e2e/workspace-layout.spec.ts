import { test, expect } from '@playwright/test';

test('voice-first layout and practical templates work on desktop and mobile with reduced motion', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByPlaceholder('Username', { exact: true }).fill(process.env.LOCAL_ADMIN_USERNAME!);
  await page.getByPlaceholder('Password', { exact: true }).fill(process.env.LOCAL_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Enter your workspace' }).click();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'Voice', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Transcript', exact: true })).toBeVisible();
    const heading = await page.getByRole('heading', { name: 'Speak. Review. Save.' }).boundingBox();
    const controls = await page.getByText(/CRM template commands/).boundingBox();
    expect(heading!.y).toBeLessThan(controls!.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`voice-${width}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Templates & Studio', exact: true }).click();
    for (const name of ['Client delivery', 'Customer support']) {
      await page.getByRole('textbox', { name: 'Search CRM templates' }).fill(name);
      const card = page.locator('.studio-template');
      await expect(card).toHaveCount(1);
      await expect(card).toContainText('3 connected objects');
      await card.click();
      await expect(page.getByRole('heading', { name: 'Review your CRM blueprint' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)).toBe(false);
      await page.screenshot({ path: testInfo.outputPath(`${name.replaceAll(' ', '-')}-${width}.png`), fullPage: true });
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    }
  }
});
