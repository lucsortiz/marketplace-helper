#!/usr/bin/env node
// Re-renders the extension icons, welcome illustrations and store images from
// store/src. Needs Playwright (not a project dependency):
//   npx -y -p playwright node scripts/render-images.cjs
// Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const src = file => path.join(root, 'store/src', file);
const out = file => path.join(root, file);

const JOBS = [
  ['icon.svg', 'icons/icon128.png', 128, 128],
  ['icon.svg', 'icons/icon48.png', 48, 48],
  ['icon-small.svg', 'icons/icon32.png', 32, 32],
  ['icon-small.svg', 'icons/icon24.png', 24, 24],
  ['icon-small.svg', 'icons/icon16.png', 16, 16],
  ['illustration-pin.html', 'media/illustration-pin.jpg', 1282, 816],
  ['illustration-wardrobe.html', 'media/illustration-wardrobe.jpg', 1294, 832],
  ['account-placeholder.html', 'media/account-placeholder.png', 256, 256],
  ['promo-small.html', 'store/promo-small.png', 440, 280],
  ['marquee.html', 'store/marquee.png', 1400, 560],
];

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (_) { console.error('Playwright not found. Run: npx -y -p playwright node scripts/render-images.cjs'); process.exit(1); }
  const browser = await playwright.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  for (const [input, output, width, height] of JOBS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    if (input.endsWith('.svg')) {
      const svg = fs.readFileSync(src(input), 'utf8');
      await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${width}px;height:${height}px;display:block}</style>${svg}`);
    } else {
      await page.goto('file://' + src(input));
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    fs.mkdirSync(path.dirname(out(output)), { recursive: true });
    const options = { path: out(output), omitBackground: output.endsWith('.png') };
    if (output.endsWith('.jpg')) options.quality = 90;
    await page.screenshot(options);
    await page.close();
    console.log(`${output} (${width}×${height})`);
  }
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
