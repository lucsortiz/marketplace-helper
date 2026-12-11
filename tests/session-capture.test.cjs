// Passive capture of the Vinted session header by the service worker.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function background() {
  const session = {}; const local = {};
  let capture = null, filter = null; const listeners = [];
  const area = bag => ({ get: async keys => Object.fromEntries([].concat(keys).filter(k => k in bag).map(k => [k, bag[k]])),
    set: async values => Object.assign(bag, values), remove: async key => { delete bag[key]; }, setAccessLevel() {} });
  const event = { addListener() {}, hasListener: () => false };
  const ctx = vm.createContext({ URL, console, importScripts() {}, setTimeout, clearTimeout,
    chrome: { storage: { local: area(local), session: area(session) },
      webRequest: { onBeforeSendHeaders: { addListener(fn, f) { capture = fn; filter = f; }, hasListener: () => false } },
      runtime: { onInstalled: event, onMessage: { addListener(fn) { listeners.push(fn); } }, getURL: p => p },
      tabs: { onRemoved: event } } });
  vm.runInContext(source('background.js'), ctx);
  const ask = msg => new Promise(resolve => { for (const fn of listeners) fn(msg, { tab: { id: 1 }, frameId: 0, url: 'https://www.vinted.es/member/1', origin: 'https://www.vinted.es' }, resolve); });
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));
  return { capture: details => capture(details), filter: () => filter, ask, settle, local };
}

test('the capture listens to every Vinted request, not only /api/*', () => {
  const bg = background();
  assert.ok(bg.filter().urls.includes('https://www.vinted.es/*'));
  assert.ok(bg.filter().types.includes('xmlhttprequest'));
});

test('a session header on a non-/api path is captured with its header name', async () => {
  const bg = background();
  bg.capture({ url: 'https://www.vinted.es/web/api/core/wardrobe/1', requestHeaders: [{ name: 'X-CSRF-Token', value: 'tok-1' }] });
  await bg.settle();
  const tokens = await bg.ask({ type: 'vinted:getTokens' });
  assert.equal(tokens.csrf, 'tok-1');
  assert.equal(tokens.csrfHeader, 'x-csrf-token');
});

test('a missing token leaves a diagnostic with paths and header names, never values', async () => {
  const bg = background();
  bg.capture({ url: 'https://www.vinted.es/web/api/core/items/123', requestHeaders: [{ name: 'x-anon-id', value: 'secret-anon' }] });
  await bg.settle();
  const tokens = await bg.ask({ type: 'vinted:getTokens', reportMissing: true, pageHint: { current: { mentionsCsrf: false } } });
  assert.equal(tokens.csrf, null);
  await bg.settle();
  const logs = JSON.stringify(Object.values(bg.local).flat());
  assert.match(logs, /captura:sesion-no-encontrada/);
  assert.match(logs, /\/web\/api\/core\/items\/:n/);
  assert.match(logs, /x-anon-id/);
  assert.doesNotMatch(logs, /secret-anon/);
});
