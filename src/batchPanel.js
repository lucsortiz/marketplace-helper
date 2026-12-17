// Progress panel for a "republish multiple" batch, shown on the own wardrobe
// above the listings (below Vinted's promotion cards). It reads the batch
// status from the coordinator, so it survives reloads and reflects work done
// from any tab. Rendered in a shadow root so Vinted's styles never leak in.
(function () {
  'use strict';
  const NS = (window.__MarketplaceHelper = window.__MarketplaceHelper || {});
  const POLL_MS = 4000;
  const HOST_ID = 'marketplace-helper-batch-panel';

  function message(key, vars) {
    const template = (NS.i18n && NS.i18n()[key]) || key;
    return template.replace(/\{(\w+)\}/g, (_, name) => (vars && vars[name] != null ? String(vars[name]) : ''));
  }
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const clock = time => new Date(time).toLocaleTimeString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit' });
  function countdown(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
    return hours ? `${hours} h ${String(minutes).padStart(2, '0')} min` : `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  const STYLES = `
    :host { all: initial; display: block; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .panel { margin: 16px 0; padding: 16px 18px 14px; border: 1px solid #ece2d8; border-radius: 12px; background: #fffaf5; color: #1f2a44;
      box-shadow: 0 1px 2px rgba(31,42,68,.04); }
    .head { display: flex; align-items: center; gap: 12px; }
    .icon { flex: none; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: #fbebe3; color: #b4532f; }
    .icon svg { width: 20px; height: 20px; }
    .active .icon svg { animation: spin 2.4s linear infinite; }
    .titles { flex: 1; min-width: 0; }
    h3 { margin: 0; font-size: 15px; line-height: 1.3; font-weight: 700; }
    .meta { margin: 2px 0 0; font-size: 12.5px; color: #6b6f7b; }
    .percent { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; color: #b4532f; }
    .close { flex: none; width: 30px; height: 30px; border: 0; border-radius: 8px; background: transparent; color: #6b6f7b; font-size: 16px; cursor: pointer; }
    .close:hover { background: rgba(31,42,68,.08); color: #1f2a44; }
    .bar { display: flex; height: 10px; margin: 14px 0 10px; border-radius: 999px; overflow: hidden; background: #f3ebe4; }
    .seg { height: 100%; transition: width .6s ease; }
    .seg.done { background: #d9734e; }
    .seg.review { background: #e9c46a; }
    .seg.error { background: #c5221f; }
    .seg.running { background: repeating-linear-gradient(135deg, #e8a184 0 8px, #f3c3ae 8px 16px); background-size: 22.6px 22.6px; animation: stripes 1s linear infinite; }
    .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 0; padding: 0; list-style: none; font-size: 12.5px; color: #4a5266; }
    .legend li { display: inline-flex; align-items: center; gap: 6px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
    .dot.done { background: #d9734e; } .dot.review { background: #e9c46a; } .dot.error { background: #c5221f; }
    .dot.running { background: #e8a184; } .dot.pending { background: #e2d6ca; } .dot.cancelled { background: #c9c2bb; }
    .status { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #ece2d8; font-size: 13px; }
    .now { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-weight: 600; }
    .now span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 60ch; }
    .pulse { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #d9734e; box-shadow: 0 0 0 0 rgba(217,115,78,.6); animation: pulse 1.6s ease-out infinite; }
    .paused .pulse { background: #e9c46a; animation: none; }
    .finished .pulse { background: #8fb59a; animation: none; }
    .eta { color: #6b6f7b; }
    .note { width: 100%; color: #866219; font-size: 12.5px; }
    a { color: #b4532f; font-weight: 600; cursor: pointer; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes stripes { to { background-position: 22.6px 0; } }
    @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(217,115,78,.55); } 100% { box-shadow: 0 0 0 9px rgba(217,115,78,0); } }
    @media (prefers-reduced-motion: reduce) { .active .icon svg, .seg.running, .pulse { animation: none; } }
  `;
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg>';

  let host = null, root = null, status = null, statusAt = 0, polling = false, ticker = null;

  function ownWardrobe() {
    return /^\/member\/\d+/.test(location.pathname || '') && document.querySelector('[data-testid="closet-seller-filters"]');
  }
  // Insert above the row holding the item count and Vinted's filter chips
  // (i.e. under Vinted's promotion cards). Falls back to just before the chips.
  function anchorFor(filters) {
    let node = filters;
    for (let depth = 0; depth < 5 && node?.parentElement; depth++) {
      const parent = node.parentElement;
      const hasCount = [...parent.children].some(child => child !== node && !child.contains(filters) && /^\s*\d[\d.,\s]*\s+\S/.test(child.textContent || ''));
      if (hasCount) return parent;
      node = parent;
    }
    return filters;
  }
  function mount() {
    const filters = ownWardrobe();
    if (!filters) return false;
    if (!host) {
      host = document.createElement('div');
      host.id = HOST_ID;
      root = host.attachShadow({ mode: 'open' });
    }
    const anchor = anchorFor(filters);
    if (host.nextElementSibling !== anchor || !host.isConnected) anchor.before(host);
    return true;
  }
  function unmount() {
    if (host) host.remove();
    clearInterval(ticker); ticker = null;
  }

  function render() {
    if (!status || !mount()) return;
    const s = status, c = s.counts, now = Date.now();
    const handled = c.done + c.review + c.error + c.cancelled;
    const percent = s.total ? Math.round((c.done / s.total) * 100) : 0;
    const paused = !s.finished && !c.running && (s.blockedUntil > now || s.limitUntil > now || s.quietUntil > now);
    const panel = el('section', `panel${s.finished ? ' finished' : ' active'}${paused ? ' paused' : ''}`);
    panel.setAttribute('aria-live', 'polite');

    const head = el('div', 'head');
    const icon = el('div', 'icon'); icon.innerHTML = ICON;
    const titles = el('div', 'titles');
    titles.append(el('h3', null, s.finished ? message('batchTitleDone') : message('batchTitle')),
      el('p', 'meta', message('batchMeta', { time: clock(s.startedAt), total: s.total })));
    head.append(icon, titles, el('div', 'percent', `${percent}%`));
    if (s.finished) {
      const close = el('button', 'close', '✕'); close.type = 'button';
      close.setAttribute('aria-label', message('closeButton'));
      close.addEventListener('click', () => { void NS.control('batch-dismiss', { id: s.id }).finally(() => { status = null; unmount(); }); });
      head.append(close);
    }

    const bar = el('div', 'bar');
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(s.total));
    bar.setAttribute('aria-valuenow', String(handled));
    for (const kind of ['done', 'review', 'error', 'running']) {
      const value = c[kind];
      if (!value) continue;
      const seg = el('div', `seg ${kind}`); seg.style.width = `${(value / s.total) * 100}%`;
      bar.append(seg);
    }

    const legend = el('ul', 'legend');
    const item = (kind, key, count) => {
      if (!count && (kind !== 'done' && !(kind === 'pending' && !s.finished))) return;
      const li = el('li'); li.append(el('span', `dot ${kind}`), message(key, { count })); legend.append(li);
    };
    item('done', 'batchDone', c.done);
    item('review', 'batchReview', c.review);
    item('error', 'batchError', c.error);
    item('pending', 'batchPending', c.pending + c.running);
    item('cancelled', 'batchCancelled', c.cancelled);

    const line = el('div', 'status');
    const nowEl = el('div', 'now');
    const label = el('span');
    nowEl.append(el('i', 'pulse'), label);
    line.append(nowEl);
    let text;
    if (s.finished) text = message('batchFinishedAt', { time: clock(s.lastDoneAt || now) });
    else if (c.running) text = s.current?.title ? message('batchRunning', { title: s.current.title }) : message('batchRunningUntitled');
    else if (s.blockedUntil > now) text = message('batchPausedVinted', { time: clock(s.blockedUntil) });
    else if (s.limitUntil > now) text = message('batchPausedLimit', { time: clock(s.limitUntil) });
    else if (s.quietUntil > now) text = message('batchPausedQuiet', { time: clock(s.quietUntil) });
    else if (s.nextItemAt > now) text = message('batchNext', { time: countdown(s.nextItemAt - now) });
    else text = message('batchPreparing');
    label.textContent = text;
    if (!s.finished) {
      const remaining = c.pending + c.running;
      const start = Math.max(now, s.nextItemAt || 0, s.blockedUntil || 0, s.limitUntil || 0, s.quietUntil || 0);
      const eta = start + Math.max(0, remaining - 1) * s.itemDelayMinutes * 60000;
      line.append(el('span', 'eta', message('batchEta', { time: clock(eta) })));
    }
    if (c.review) line.append(el('span', 'note', message('batchReviewNote')));
    if (c.error) {
      const link = el('a', null, message('batchErrorsLink'));
      link.addEventListener('click', () => { void chrome.runtime.sendMessage({ type: 'republish:openPending' }).catch(() => {}); });
      line.append(link);
    }
    panel.append(head, bar, legend, line);
    root.replaceChildren(Object.assign(document.createElement('style'), { textContent: STYLES }), panel);

    // A countdown needs a per-second refresh between polls.
    clearInterval(ticker); ticker = null;
    if (!s.finished && !c.running && s.nextItemAt > now) ticker = setInterval(() => {
      if (Date.now() >= status.nextItemAt) { clearInterval(ticker); ticker = null; void refresh(); return; }
      label.textContent = message('batchNext', { time: countdown(status.nextItemAt - Date.now()) });
    }, 1000);
  }

  async function refresh() {
    if (polling) return;
    if (!ownWardrobe()) { unmount(); return; }
    polling = true;
    try {
      const { batch } = await NS.control('batch-status');
      status = batch || null; statusAt = Date.now();
      if (status) render(); else unmount();
    } catch (_) {} finally { polling = false; }
  }
  NS.refreshBatchPanel = refresh;

  setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refresh(); });
  setTimeout(() => { void refresh(); }, 1200);
})();
