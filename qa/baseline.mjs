import { browser, capture, sizes, save } from './browser.mjs';
const report = [];
for (const [width, height] of sizes) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('https://toan11-studio.vercel.app/');
  for (const [i, name] of ['geo', 'sketch', 'trig', 'graph'].entries()) {
    await page.locator('nav button').nth(i).click();
    await capture(page, 'old-' + name + '-' + width);
    report.push({
      name,
      width,
      dimensions: await page.evaluate(() =>
        [...document.querySelectorAll('header,main,aside,main canvas')].map((n) => [
          n.tagName,
          n.clientWidth,
          n.clientHeight,
          n.getBoundingClientRect().top,
        ])
      ),
    });
  }
  await page.close();
}
save('baseline', report);
await browser.close();
