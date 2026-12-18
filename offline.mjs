import { build } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const result = await build({
  logLevel: 'error',
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const bundles = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
const scripts = bundles.filter((x) => x.type === 'chunk');
const css = bundles.find((x) => x.fileName.endsWith('.css'));
if (scripts.length !== 1 || !css) throw new Error('Cần một tệp JS và CSS');
const logo = 'data:image/svg+xml;base64,' + readFileSync('public/mark.svg').toString('base64');
const source = readFileSync('index.html', 'utf8');
const code = scripts[0].code.replaceAll('/mark.svg', logo).replace(/<\/script/gi, '<\\/script');
const html = source
  .replaceAll('/mark.svg', logo)
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace(/<script[^>]+><\/script>/, () => '<script type="module">' + code + '</script>');
writeFileSync('Toan11-Studio.html', html);
console.log('Toan11-Studio.html', Buffer.byteLength(html), 'bytes');
