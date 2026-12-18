import { browser, capture, audit, save } from './browser.mjs';
import assert from 'node:assert/strict';
const report = [],
  errors = [];
try {
  for (const [width, height] of [
    [375, 812],
    [1440, 900],
    [768, 1024],
  ]) {
    const phone = width < 960;
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: phone });
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errors.push(e.message));
    const find = (s) => p.locator(s);
    const press = (l) => (phone ? l.tap() : l.click());
    const click = (name) => press(p.getByRole('button', { name, exact: true }));
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('toan11.v2.sketch')));
    const c = find('.sketch-paper canvas');
    const count = async (n) => assert.equal(await find('.cross-count').innerText(), n + ' giao điểm');
    const pose = (key) => find('.space-tools select').selectOption(key);
    async function rotate(el, gesture = false) {
      const { x, y, width: w, height: h } = await el.boundingBox();
      const start = { x: x + w * 0.32, y: y + h * 0.44 };
      if (phone && gesture) {
        const cdp = await p.context().newCDPSession(p);
        const send = (type, dx, dy) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: type === 'touchEnd' ? [] : [{ x: start.x + dx, y: start.y + dy }],
          });
        await send('touchStart', 0, 0);
        await send('touchMove', 36, 18);
        await send('touchMove', 90, 50);
        await send('touchEnd', 0, 0);
        await p.waitForTimeout(200);
        await cdp.detach();
      } else {
        await p.mouse.move(start.x, start.y);
        await p.mouse.down();
        await p.mouse.move(start.x + 90, start.y + 50, { steps: 9 });
        await p.mouse.up();
      }
    }
    try {
      await p.goto(process.env.URL || 'http://127.0.0.1:5174/');
      await find('.problem textarea').fill("Hình lập phương ABCD.A'B'C'D'. I = AC ∩ B'D'.");
      await press(find('.build'));
      await find('.orbit svg').waitFor();
      assert.match(await find('.feedback').innerText(), /chéo nhau/);
      await find('.camera select').selectOption('top');
      assert.equal(await find('.orbit text').count(), 8);
      assert.equal(await find('.auto-points').count(), 0);
      await rotate(find('.orbit'));
      assert.equal(await find('.orbit text').count(), 8);
      await find('nav button').nth(1).click();
      await click('Xoay 3D');
      await click('Thử hai đoạn chéo nhau');
      await count(0);
      assert.match(await find('.sketch-status').innerText(), /chéo nhau/);
      await capture(p, 'skew-' + width);
      const img = () => c.evaluate((canvas) => canvas.toDataURL());
      const before = await img(),
        shapes = await read();
      await rotate(c);
      assert.ok(before !== (await img()), 'drag rotates');
      await count(0);
      assert.deepEqual(await read(), shapes);
      await capture(p, 'space-' + width);
      const issues = await audit(p);
      await pose('side');
      await count(0);
      await pose('front');
      await find('.sketch-status select').selectOption({ index: 2 });
      await click('Hạ hình một ô');
      await count(0);
      await click('Hạ hình một ô');
      await count(1);
      await capture(p, 'hit-' + width);
      await press(p.getByTitle('Hoàn tác nét vừa vẽ'));
      await count(0);
      await press(p.getByTitle('Làm lại nét vẽ'));
      await count(1);
      await rotate(c);
      await count(1);
      await press(p.getByTitle('Xóa hết hình'));
      await pose('front');
      const local = async (x, y) => {
        const b = await c.boundingBox();
        const a = b.x + b.width / 2 + x,
          d = b.y + b.height / 2 + y;
        return phone ? p.touchscreen.tap(a, d) : p.mouse.click(a, d);
      };
      await click('Nối đoạn');
      await local(-90, -60);
      await local(90, 60);
      await click('Nâng mặt vẽ một ô');
      await local(-90, 60);
      await local(90, -60);
      await count(0);
      const [a, b] = await read();
      assert.equal(a.a.z ?? 0, 0);
      assert.equal(b.a.z, 32);
      // Tap the centres of the two visible endpoints after grid snapping.
      const left = await c.evaluate((canvas) => {
        const ctx = canvas.getContext('2d');
        const w = canvas.width,
          h = canvas.height,
          r = canvas.width / canvas.clientWidth;
        const pixels = ctx.getImageData(0, 0, w, h).data;
        return [-1, 1].map((side) => {
          let sx = 0,
            sy = 0,
            n = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const x = (((i / 4) % w) - w / 2) / r,
              y = (Math.floor(i / 4 / w) - h / 2) / r;
            if (
              Math.abs(x + 90) < 32 &&
              Math.abs(y - side * 60) < 32 &&
              pixels[i] === 97 &&
              pixels[i + 1] === 68 &&
              pixels[i + 2] === 218
            ) {
              sx += x;
              sy += y;
              n++;
            }
          }
          return [sx / n, sy / n];
        });
      });
      for (const [x, y] of left) await local(x, y);
      const next = await read();
      assert.equal(next.length, 3);
      assert.equal(next[2].a.z ?? 0, 0);
      assert.equal(next[2].b.z, 32);
      await pose('tilt');
      await count(0);
      const download = p.waitForEvent('download');
      await press(p.getByTitle('Tải bảng vẽ PNG'));
      assert.match((await download).suggestedFilename(), /png$/);
      await click('Về 2D');
      await p.reload();
      await find('nav button').nth(1).click();
      await click('Xoay 3D');
      await count(0);
      assert.deepEqual(await read(), next);
      const prior = await img();
      await rotate(c, true);
      assert.ok(prior !== (await img()), 'touch rotates');
      await count(0);
      const sizes = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.sketch-board,.sketch-tools,.space-tools,.sketch-status,.sketch-paper'
          ),
        ].map((el) => [el.className, el.clientWidth, el.scrollWidth, el.clientHeight])
      );
      report.push({ width, sizes, issues });
      console.log(
        width,
        sizes,
        issues.map((i) => i[0])
      );
      save('space', { report, errors });
    } catch (e) {
      console.log(errors);
      await capture(p, 'failed-space');
      throw e;
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
