import { browser, capture, save, audit } from './browser.mjs';
import assert from 'node:assert/strict';
const url = process.env.URL || 'http://127.0.0.1:5174/';
const report = [],
  errors = [];
try {
  for (const width of [1440, 375, 768]) {
    const mobile = width < 960;
    const p = await browser.newPage({
      viewport: { width, height: width === 375 ? 812 : width === 768 ? 1024 : 900 },
      hasTouch: mobile,
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const find = (s) => p.locator(s);
    const tap = (locator) => (mobile ? locator.tap() : locator.click());
    const click = (name) => tap(p.getByRole('button', { name, exact: true }));
    const title = (t) => tap(p.getByTitle(t, { exact: true }).filter({ visible: true }));
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('toan11.v2.sketch')));
    const touch = ({ x, y }) => (mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const canvas = find('.sketch-paper canvas');
    const local = async (x, y) => {
      const rect = await canvas.boundingBox();
      return touch({ x: rect.x + x, y: rect.y + y });
    };
    const pointOn3D = async (name) => {
      const xy = await find('.orbit [data-name="' + name + '"]')
        .last()
        .evaluate((el) => {
          const mat = el.getScreenCTM();
          for (const k of [0.26, 0.76, 0.4, 0.1, 0.9, 0.55, 0.65]) {
            const { x, y } = el.getPointAtLength(k * el.getTotalLength()).matrixTransform(mat);
            if (document.elementFromPoint(x, y) === el) return { x, y };
          }
        });
      assert.ok(xy, 'Điểm có thể chọn trên ' + name);
      await touch(xy);
    };
    try {
      await p.goto(url);
      await find('.orbit svg').waitFor();
      await find('.model select').selectOption('pyramid_parallelogram');
      if (await p.getByTitle('Xóa nét dựng').isEnabled()) await title('Xóa nét dựng');
      for (const k of ['Nối đoạn', 'A', 'C', 'B', 'D', 'Xong']) await click(k);
      assert.match(await find('.auto-points').innerText(), /I/);
      await pointOn3D('AC');
      assert.equal(await find('.segment-actions strong').innerText(), 'AC');
      await title('Đổi sang nét đứt');
      await capture(p, 'edge-' + width);
      const issues = await audit(p);
      await title('Xóa nét đã chọn');
      assert.equal(await find('.auto-points').count(), 0);
      await title('Hoàn tác (Ctrl+Z)');
      assert.match(await find('.auto-points').innerText(), /I/);
      for (const k of ['Nối đoạn', 'S', 'I', 'Xong']) await click(k);
      assert.equal(await find('[data-name=SI]').count(), 1);
      let confirmed = false;
      p.once('dialog', async (d) => {
        confirmed = true;
        await d.accept();
      });
      await pointOn3D('AC');
      await title('Xóa nét đã chọn');
      assert(confirmed);
      assert.equal(await find('[data-name=SI]').count(), 0);
      await pointOn3D('AB');
      await title('Ẩn đoạn có sẵn');
      assert.equal(await find('[data-name=AB]').count(), 0);
      await title('Tùy chỉnh hiển thị');
      await click('Hiện lại các đoạn đã ẩn');
      assert.equal(await find('[data-name=AB]').count(), 1);
      await title('Xóa nét dựng');
      await pointOn3D('AB');
      await click('Lấy trung điểm AB');
      assert.equal(await find('.orbit text').count(), 6);
      await pointOn3D('AB');
      await find('.scene .segment-actions select').selectOption(String(1 / 3));
      assert.equal(await find('.orbit text').count(), 7);
      await title('Xóa nét dựng');
      for (const k of ['Tô mặt', 'S', 'A', 'C', 'S', 'B', 'D', 'Xong']) await click(k);
      assert.equal(await find('[data-segment^="trace:"]').count(), 1);
      await capture(p, 'planes-' + width);
      console.log(width, 'đoạn 3D, giao điểm, giao tuyến');
      await tap(find('nav button').nth(1));
      await click('Nối đoạn');
      for (const [x, y] of [
        [67, 101],
        [259, 229],
        [69, 227],
        [257, 100],
      ])
        await local(x, y);
      const [a, b] = await read();
      assert.deepEqual(a.a, { x: 64, y: 96 });
      assert.deepEqual(b.b, { x: 256, y: 96 });
      await click('Chọn đoạn');
      await local(112, 128);
      await click('Lấy trung điểm AB');
      assert.match(await find('.sketch-status').innerText(), /đã có/);
      await find('.sketch-paper .segment-actions select').selectOption(String(1 / 3));
      assert.equal((await read())[0].sides[0].marks[0], 1 / 3);
      await local(112, 128);
      await title('Đổi sang nét đứt');
      assert.equal((await read())[0].sides[0].dashed, true);
      await capture(p, 'selected-' + width);
      issues.push(...(await audit(p)));
      await title('Xóa nét đã chọn');
      assert.equal((await read()).length, 1);
      await title('Hoàn tác nét vừa vẽ');
      await title('Xóa hết hình');
      await title('Chèn nhanh hình vuông');
      const [square] = await read();
      const [u, v] = square.points;
      await local((u.x + v.x) / 2, u.y);
      await click('Lấy trung điểm AB');
      assert.equal((await read())[0].sides[0].marks[0], 0.5);
      await local((u.x + v.x) / 2, u.y);
      await title('Xoay hình đang chọn');
      await click('+90°');
      assert(Math.abs((await read())[0].points[0].x - v.x) < 0.01);
      await click('Xong');
      await local(v.x, (v.y + square.points[2].y) / 2);
      await title('Xóa nét đã chọn');
      assert.equal(await find('.sketch-status option').count(), 4);
      await title('Hoàn tác nét vừa vẽ');
      await click('Vẽ tay');
      const box = await canvas.boundingBox();
      await p.mouse.move(box.x + 39, box.y + 41);
      await p.mouse.down();
      await p.mouse.move(box.x + 194, box.y + 43, { steps: 16 });
      await p.mouse.up();
      const line = (await read()).at(-1);
      assert.equal(line.kind, 'line');
      assert.deepEqual(line.a, { x: 32, y: 32 });
      assert.deepEqual(line.b, { x: 192, y: 32 });
      console.log(width, 'căn lưới, sửa cạnh, xoay hình, chia đoạn');
      await click('Hạ ⊥ đường');
      await local(128, 224);
      await local(110, 32);
      const perpendicular = (await read()).at(-1);
      assert.equal(perpendicular.a.x, perpendicular.b.x);
      assert.equal(perpendicular.b.y, 32);
      await click('Ký hiệu và công thức 3D');
      await tap(p.getByText('Thể tích khối chóp', { exact: true }));
      await find('.note-row .katex').first().waitFor();
      assert.equal(await find('.katex-error').count(), 0);
      await click('Đề 3D');
      await find('.problem textarea').fill('Hình chóp S.ABCD. ');
      await click('Công thức');
      await tap(p.getByText('Giao điểm', { exact: true }));
      assert.equal(await find('.problem textarea').inputValue(), 'Hình chóp S.ABCD. I = AC ∩ BD');
      await click('Dựng hình từ đề');
      await find('.orbit svg').waitFor();
      assert.match(await find('.auto-points').innerText(), /I/);
      await p.reload();
      await find('.orbit svg').waitFor();
      assert.match(await find('.auto-points').innerText(), /I/);
      assert.deepEqual((await read()).at(-1), perpendicular);
      report.push({ width, issues });
      save('drawing', { report, errors });
      console.log(
        width,
        'đề 3D, công thức, tải lại',
        issues.map((i) => i[0])
      );
    } catch (e) {
      await capture(p, 'fail-drawing');
      console.log(errors);
      throw e;
    }
    await p.close();
  }
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
