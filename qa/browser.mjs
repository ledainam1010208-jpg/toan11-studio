import { chromium } from 'playwright';
import fs from 'node:fs';
export const sizes = [
  [375, 812],
  [768, 1024],
  [1440, 900],
];
export const browser = await chromium.launch(
  fs.existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' }
);
export const save = (name, v) => fs.writeFileSync('qa/' + name + '.json', JSON.stringify(v, null, 2));
export async function capture(p, name) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'qa/' + name + '.png', fullPage: true });
}
export async function audit(p) {
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  return await p.evaluate(async () =>
    (
      await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })
    ).violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
  );
}
