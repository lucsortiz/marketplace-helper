// Price parsing used by the republish dialog and the wardrobe card snapshot.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/republishDialog.js'), 'utf8');

test('prices are read in European and English formats', () => {
  const ctx = vm.createContext({ window: {}, document: { documentElement: { lang: 'es' } }, navigator: {}, Intl });
  vm.runInContext(source, ctx);
  const parse = ctx.window.__MarketplaceHelper.parsePrice;
  const cases = [['21,00 €', 21], ['1.250,50 €', 1250.5], ['1,250.50', 1250.5], ['19.5', 19.5], ['19,99', 19.99],
    ['1.250', 1250], ['180', 180], [180, 180], ['12.345.678', 12345678], ['7,9', 7.9], ['abc', 0], ['0', 0], ['', 0], [null, 0]];
  for (const [input, expected] of cases) assert.equal(parse(input), expected, String(input));
});
