// After a successful republish: reload the wardrobe when the tab is focused,
// otherwise show a "content may be out of date" banner with a refresh button.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/content.js'), 'utf8');
const code = source.slice(source.indexOf('  const queue = ['), source.indexOf('  async function queueAllItems('));
const flush = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };

function element(tag) {
  const el = { tag, children: [], attributes: {}, listeners: {}, className: '', textContent: '', id: '', disabled: false,
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    remove() { this.removed = true; },
    querySelector(selector) { return this.children.find(child => `.${child.className}` === selector) || null; } };
  return el;
}

function run({ focused, republish = async () => ({ ok: true }) }) {
  const body = element('body'); const head = element('head');
  const timers = [];
  let reloaded = 0;
  const document = {
    visibilityState: focused ? 'visible' : 'hidden', hasFocus: () => focused,
    head, body, createElement: element, querySelectorAll: () => [], querySelector: selector => selector.includes('closet-seller-filters') ? {} : null,
    getElementById: id => [...head.children, ...body.children].find(el => el.id === id && !el.removed) || null,
  };
  const context = vm.createContext({
    location: { origin: 'https://www.vinted.es', pathname: '/member/123', reload: () => { reloaded++; } },
    document, getComputedStyle: () => ({ visibility: 'visible' }), bulkRunning: false,
    chrome: { runtime: { id: 'extension', onMessage: { addListener() {} }, sendMessage: async () => null } },
    setInterval: () => 1, clearInterval() {}, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    formatClock: () => '14h00', updateQueueSummaryButton() {},
    message: (key, vars) => JSON.stringify({ key, ...vars }), phaseLabel: () => '',
    setCancelVisual() {}, showRepublishFailure() {}, republishErrorMessage: () => 'Error',
    savedErrorsByItem: new Map(), async syncSavedErrors() {},
    NS: {
      i18n: () => ({ relistButton: 'Republicar', relistAllButton: 'Republicar todo', clickToCancel: 'Cancelar' }),
      setChipButtonText() {}, setButtonText() {}, showNotice() {}, reportError(scope, error) { throw new Error('unexpected error report: ' + (error && error.message)); },
      async control(action) { return action === 'state' ? { settings: { itemDelay: 6 }, gates: {} } : {}; },
      republish: (...args) => republish(...args),
    },
  });
  vm.runInContext(code, context);
  return { context, body, timers, reloaded: () => reloaded };
}

test('in a background tab, successes show one banner with a running count and never reload', async () => {
  const e = run({ focused: false });
  e.context.startBulk({}, '123', [{ itemId: '1' }, { itemId: '2' }]);
  await flush();
  const banners = e.body.children.filter(el => el.id === 'marketplace-helper-stale');
  assert.equal(banners.length, 1);
  const text = banners[0].querySelector('.mh-stale__msg').textContent;
  assert.deepEqual(JSON.parse(text), { key: 'staleBanner', count: 2 });
  assert.equal(JSON.parse(banners[0].querySelector('.mh-stale__refresh').textContent).key, 'staleRefresh');
  assert.equal(e.timers.length, 0);
  assert.equal(e.reloaded(), 0);
});

test('the banner refresh button reloads once it is safe', async () => {
  const e = run({ focused: false });
  e.context.startBulk({}, '123', [{ itemId: '1' }]);
  await flush();
  const banner = e.body.children.find(el => el.id === 'marketplace-helper-stale');
  const refresh = banner.querySelector('.mh-stale__refresh');
  refresh.listeners.click();
  assert.equal(refresh.disabled, true);
  assert.equal(JSON.parse(refresh.textContent).key, 'staleWaiting');
  // The user-initiated attempt is scheduled immediately; run it.
  e.timers.shift().fn(); await flush();
  e.timers.shift().fn();
  assert.equal(e.reloaded(), 1);
});

test('in a focused tab, a success schedules a reload and shows no banner', async () => {
  const e = run({ focused: true });
  e.context.startBulk({}, '123', [{ itemId: '1' }]);
  await flush();
  assert.equal(e.body.children.some(el => el.id === 'marketplace-helper-stale'), false);
  assert.equal(e.timers[0].ms, 3000);
});

test('a listing kept under review by Vinted does not stop the batch', async () => {
  const calls = [];
  const e = run({ focused: false, republish: async itemId => { calls.push(itemId); return itemId === '1' ? { ok: false, review: true, itemId } : { ok: true }; } });
  e.context.startBulk({}, '123', [{ itemId: '1' }, { itemId: '2' }, { itemId: '3' }]);
  await flush();
  assert.deepEqual(calls, ['1', '2', '3']);
  const banner = e.body.children.find(el => el.id === 'marketplace-helper-stale');
  assert.deepEqual(JSON.parse(banner.querySelector('.mh-stale__msg').textContent), { key: 'staleBanner', count: 3 });
});
