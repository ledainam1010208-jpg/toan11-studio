import { browser, capture, save, audit } from './browser.mjs';
import assert from 'node:assert/strict';
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(6000);
const failures = [];
page.on('pageerror', (e) => failures.push(e.message));
await page.addInitScript(() => {
  window.metrics = { lcp: 0, cls: 0, eventMax: 0 };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.metrics.lcp = e.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.metrics.cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries())
      if (e.interactionId) window.metrics.eventMax = Math.max(window.metrics.eventMax, e.duration);
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
});
const url = process.env.URL || 'http://127.0.0.1:5174/';
try {
  await page.goto(url);
  await page.locator('.orbit svg').waitFor();
  await capture(page, 'laptop');
  await page.route(/(LimitGraphStudio|TrigStudio).*(js|tsx)/, async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await r.continue();
  });
  await page.locator('nav button').nth(3).click();
  await page.getByText('Đang tải công cụ…').waitFor();
  await capture(page, 'loading');
  await page.locator('.graph-plot').waitFor();
  await page.locator('nav button').nth(0).click();
  await page.getByTitle('Chế độ tối').click();
  const issues = await audit(page);
  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => [
    document.activeElement.tagName,
    getComputedStyle(document.activeElement).outlineStyle,
    matchMedia('(prefers-reduced-motion: reduce)').matches,
  ]);
  assert.deepEqual(focus, ['BUTTON', 'solid', true]);
  const metrics = await page.evaluate(() => window.metrics);
  const overflow = [];
  for (const width of [320, 360, 390, 430, 600, 720, 820, 960, 1024, 1152, 1280, 1536, 1920]) {
    await page.setViewportSize({ width, height: Math.max(740, Math.round(width * 0.56)) });
    await page.waitForTimeout(100);
    const sizes = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.geo-toolbar,.top,.construct,.palette')].map(
        (el) => [el.className, el.clientWidth, el.scrollWidth]
      )
    );
    if (sizes.some((el) => el[2] > el[1] + 1)) overflow.push([width, sizes]);
  }
  const phone = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  await phone.goto(url);
  await phone.getByRole('button', { name: 'Trung điểm' }).tap();
  await phone.getByRole('button', { name: 'S', exact: true }).tap();
  await phone.getByRole('button', { name: 'D', exact: true }).tap();
  assert.equal(await phone.locator('.orbit text').count(), 7);
  await phone.getByRole('button', { name: 'Xong' }).tap();
  await phone.getByTitle('Hoàn tác (Ctrl+Z)').tap();
  await phone.getByRole('button', { name: 'Ghi chú' }).tap();
  await phone.locator('.notes textarea').fill('Bài học $pi/3$');
  await phone.locator('.note-row .katex').waitFor();
  const result = { issues, focus, metrics, overflow, failures };
  save('final', result);
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
