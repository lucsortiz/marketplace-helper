// Republish dialog shown before relisting: pick which listings to republish
// and, for each one, an optional new price (with −5/−10/−15 % presets).
// Rendered in a shadow root so Vinted's styles and ours never mix.
(function () {
  'use strict';
  const NS = (window.__MarketplaceHelper = window.__MarketplaceHelper || {});
  const PRESETS = [5, 10, 15];

  // "1.250,50 €", "1,250.50", "21,00", "19.5" → number (0 when unreadable).
  // With both separators the last one is the decimal mark; a lone separator
  // followed by exactly three digits ("1.250") is a thousands separator.
  function parsePrice(value) {
    let text = String(value ?? '').replace(/[^\d.,]/g, '');
    if (!/\d/.test(text)) return 0;
    const lastComma = text.lastIndexOf(','), lastDot = text.lastIndexOf('.');
    if (lastComma >= 0 && lastDot >= 0) {
      const decimal = lastComma > lastDot ? ',' : '.';
      text = text.split(decimal === ',' ? '.' : ',').join('').replace(decimal, '.');
    } else {
      const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : '';
      if (sep) {
        const parts = text.split(sep);
        text = parts.length > 2 || parts[1].length === 3 ? parts.join('') : parts.join('.');
      }
    }
    const amount = Number(text);
    return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
  }
  const round2 = amount => Math.round(amount * 100) / 100;
  function locale() {
    return (document.documentElement.lang || navigator.language || 'es').split('-')[0] || 'es';
  }
  // Amount for the input, with the page's decimal mark ("18,00" in Spanish).
  function inputAmount(amount) {
    const text = amount.toFixed(2);
    let decimal = '.';
    try { decimal = new Intl.NumberFormat(locale()).formatToParts(1.5).find(part => part.type === 'decimal')?.value || '.'; } catch (_) {}
    return decimal === ',' ? text.replace('.', ',') : text;
  }
  function formatMoney(amount, currency) {
    try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: currency || 'EUR' }).format(amount); }
    catch (_) { return `${amount.toFixed(2)} ${currency || ''}`.trim(); }
  }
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

  const STYLES = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .backdrop { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-items: center; padding: 16px;
      background: rgba(31,42,68,.55); backdrop-filter: blur(2px); }
    .dialog { width: min(920px, 100%); max-height: min(88vh, 900px); display: flex; flex-direction: column;
      background: #fff; color: #1f2a44; border-radius: 16px; box-shadow: 0 30px 80px rgba(31,42,68,.35); overflow: hidden; }
    header { padding: 20px 24px 14px; border-bottom: 1px solid #ece2d8; }
    h2 { margin: 0 0 4px; font-size: 20px; line-height: 1.3; font-weight: 700; letter-spacing: -.2px; }
    .sub { margin: 0; color: #6b6f7b; font-size: 13px; line-height: 1.5; }
    .notes { margin: 10px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 12.5px; color: #866219; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 10px 24px; background: #fbf7f2; border-bottom: 1px solid #ece2d8; font-size: 13px; }
    .toolbar .spacer { flex: 1; }
    .toolbar .label { color: #6b6f7b; }
    .list { overflow-y: auto; overscroll-behavior: contain; padding: 4px 0; flex: 1 1 auto; min-height: 120px; }
    .list.single { min-height: 0; padding: 0; }
    .list.single .row { border-bottom: 0; }
    .row { display: grid; grid-template-columns: 28px 64px minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 12px 24px; border-bottom: 1px solid #f3ebe4; }
    .row.single { grid-template-columns: 64px minmax(0, 1fr) auto; }
    .row.off { opacity: .45; }
    .row.off .price-edit { pointer-events: none; }
    .thumb { width: 64px; height: 64px; border-radius: 10px; object-fit: cover; background: #f3ebe4; display: block; }
    .thumb.empty { display: grid; place-items: center; color: #a77d6b; font-size: 22px; }
    .info { min-width: 0; }
    .title { margin: 0 0 4px; font-size: 14px; font-weight: 600; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .current { margin: 0; font-size: 12.5px; color: #6b6f7b; }
    .current s { color: #a77d6b; }
    .price-edit { display: grid; gap: 6px; justify-items: end; }
    .price-label { font-size: 11.5px; color: #6b6f7b; }
    .money { display: inline-flex; align-items: center; height: 38px; border: 1px solid #ece2d8; border-radius: 9px; background: #fff; overflow: hidden; }
    .money:focus-within { border-color: #b4532f; box-shadow: 0 0 0 3px rgba(180,83,47,.15); }
    .money.invalid { border-color: #c5221f; box-shadow: 0 0 0 3px rgba(197,34,31,.12); }
    .money input { width: 86px; height: 100%; border: 0; padding: 0 8px; font-size: 15px; text-align: right; color: #1f2a44; background: transparent; outline: none; font-variant-numeric: tabular-nums; }
    .money span { padding: 0 10px 0 2px; color: #6b6f7b; font-size: 13px; }
    .presets { display: flex; gap: 6px; }
    button { font: inherit; cursor: pointer; }
    .chip { height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid #ece2d8; background: #fff; color: #1f2a44; font-size: 12px; font-weight: 600; }
    .chip:hover { border-color: #e2b9a6; background: #fbebe3; color: #93411f; }
    .chip.active { background: #b4532f; border-color: #b4532f; color: #fff; }
    .chip.reset { color: #6b6f7b; font-weight: 500; }
    input[type=checkbox] { width: 18px; height: 18px; accent-color: #b4532f; cursor: pointer; margin: 0; }
    label.check { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
    footer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 24px; border-top: 1px solid #ece2d8; background: #fff; }
    footer .summary { flex: 1 1 260px; font-size: 13px; color: #6b6f7b; line-height: 1.45; }
    footer .summary strong { color: #1f2a44; }
    footer a { color: #b4532f; }
    .btn { height: 42px; padding: 0 18px; border-radius: 9px; border: 1px solid #ece2d8; background: #fff; color: #1f2a44; font-size: 14px; font-weight: 600; }
    .btn:hover { background: #fbf7f2; }
    .btn.primary { background: #b4532f; border-color: #b4532f; color: #fff; }
    .btn.primary:hover { background: #93411f; }
    .btn:disabled { opacity: .5; cursor: not-allowed; }
    @media (max-width: 640px) {
      .row { grid-template-columns: 24px 52px minmax(0, 1fr); }
      .row.single { grid-template-columns: 52px minmax(0, 1fr); }
      .thumb { width: 52px; height: 52px; }
      .price-edit { grid-column: 1 / -1; justify-items: start; }
    }
  `;

  /**
   * options.items: [{ key, id, title, previewUrl, amount, currency }]
   * options.multiple: list with checkboxes (true) or a single listing (false)
   * options.notes: extra lines under the title
   * options.estimate(count): text with the estimated duration for `count` listings
   * Resolves to null when cancelled, otherwise [{ key, id, newPrice }] for the
   * chosen listings (newPrice is null when the price was left unchanged).
   */
  function showRepublishDialog(options = {}) {
    const items = (options.items || []).map(item => ({ ...item, amount: parsePrice(item.amount) }));
    const multiple = options.multiple !== false;
    return new Promise(resolve => {
      document.getElementById('marketplace-helper-republish-dialog')?.remove();
      const host = el('div'); host.id = 'marketplace-helper-republish-dialog';
      const root = host.attachShadow({ mode: 'open' });
      const style = el('style'); style.textContent = STYLES;
      const backdrop = el('div', 'backdrop');
      const dialog = el('div', 'dialog');
      dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'mh-title');

      const header = el('header');
      const title = el('h2', null, multiple ? message('republishDialogTitleMany') : message('republishDialogTitleOne'));
      title.id = 'mh-title';
      header.append(title, el('p', 'sub', multiple ? message('republishDialogLeadMany') : message('republishDialogLeadOne')));
      if (options.notes?.length) {
        const notes = el('ul', 'notes');
        for (const note of options.notes) notes.append(el('li', null, note));
        header.append(notes);
      }

      const rows = items.map(item => {
        const row = el('div', multiple ? 'row' : 'row single');
        const state = { item, selected: true, input: null, row, preset: null };
        let check = null;
        if (multiple) {
          check = el('input'); check.type = 'checkbox'; check.checked = true;
          check.setAttribute('aria-label', message('republishDialogSelect', { title: item.title }));
          check.addEventListener('change', () => { state.selected = check.checked; row.classList.toggle('off', !check.checked); update(); });
          state.check = check;
        }
        let thumb;
        if (item.previewUrl) { thumb = el('img', 'thumb'); thumb.src = item.previewUrl; thumb.alt = ''; thumb.loading = 'lazy'; thumb.referrerPolicy = 'no-referrer'; }
        else thumb = el('div', 'thumb empty', '▢');
        const info = el('div', 'info');
        info.append(el('p', 'title', item.title || `#${item.id}`));
        const current = el('p', 'current'); info.append(current);

        const edit = el('div', 'price-edit');
        const label = el('span', 'price-label', message('republishDialogNewPrice'));
        const money = el('label', 'money');
        const input = el('input'); input.type = 'text'; input.inputMode = 'decimal'; input.autocomplete = 'off';
        input.value = item.amount ? inputAmount(item.amount) : '';
        input.setAttribute('aria-label', `${message('republishDialogNewPrice')} – ${item.title || item.id}`);
        money.append(input, el('span', null, item.currency || 'EUR'));
        const presets = el('div', 'presets');
        const chips = PRESETS.map(percent => {
          const chip = el('button', 'chip', `−${percent}%`); chip.type = 'button';
          chip.title = message('republishDialogPresetTitle', { percent });
          chip.addEventListener('click', () => {
            if (!item.amount) return;
            input.value = inputAmount(round2(item.amount * (1 - percent / 100)));
            state.preset = percent; refreshRow(); update();
          });
          return chip;
        });
        const reset = el('button', 'chip reset', '↺'); reset.type = 'button';
        reset.title = message('republishDialogKeepPrice'); reset.setAttribute('aria-label', message('republishDialogKeepPrice'));
        reset.addEventListener('click', () => { input.value = item.amount ? inputAmount(item.amount) : ''; state.preset = null; refreshRow(); update(); });
        presets.append(...chips, reset);
        edit.append(label, money, presets);
        input.addEventListener('input', () => { state.preset = null; refreshRow(); update(); });

        function refreshRow() {
          const value = parsePrice(input.value);
          const changed = value > 0 && item.amount > 0 && value !== item.amount;
          current.textContent = '';
          if (item.amount) {
            current.append(message('republishDialogCurrent') + ' ');
            if (changed) { const old = el('s', null, formatMoney(item.amount, item.currency)); current.append(old, ` → ${formatMoney(value, item.currency)}`); }
            else current.append(formatMoney(item.amount, item.currency));
          } else current.textContent = message('republishDialogUnknownPrice');
          money.classList.toggle('invalid', input.value.trim() !== '' && !(value > 0));
          chips.forEach((chip, index) => chip.classList.toggle('active', state.preset === PRESETS[index]));
          chips.forEach(chip => { chip.disabled = !item.amount; });
        }
        state.input = input; state.refresh = refreshRow;
        if (multiple) row.append(check, thumb, info, edit); else row.append(thumb, info, edit);
        refreshRow();
        return state;
      });

      const list = el('div', multiple ? 'list' : 'list single'); list.append(...rows.map(state => state.row));

      let toolbar = null, selectAll = null;
      if (multiple) {
        toolbar = el('div', 'toolbar');
        const allLabel = el('label', 'check');
        selectAll = el('input'); selectAll.type = 'checkbox'; selectAll.checked = true;
        selectAll.addEventListener('change', () => {
          for (const state of rows) { state.selected = selectAll.checked; state.check.checked = selectAll.checked; state.row.classList.toggle('off', !selectAll.checked); }
          update();
        });
        allLabel.append(selectAll, message('republishDialogSelectAll'));
        const applyLabel = el('span', 'label', message('republishDialogApplyAll'));
        const applyChips = el('div', 'presets');
        for (const percent of PRESETS) {
          const chip = el('button', 'chip', `−${percent}%`); chip.type = 'button';
          chip.addEventListener('click', () => {
            for (const state of rows) if (state.selected && state.item.amount) {
              state.input.value = inputAmount(round2(state.item.amount * (1 - percent / 100))); state.preset = percent; state.refresh();
            }
            update();
          });
          applyChips.append(chip);
        }
        const resetAll = el('button', 'chip reset', '↺'); resetAll.type = 'button';
        resetAll.title = message('republishDialogKeepPrice'); resetAll.setAttribute('aria-label', message('republishDialogKeepPrice'));
        resetAll.addEventListener('click', () => {
          for (const state of rows) if (state.selected) { state.input.value = state.item.amount ? inputAmount(state.item.amount) : ''; state.preset = null; state.refresh(); }
          update();
        });
        applyChips.append(resetAll);
        toolbar.append(allLabel, el('span', 'spacer'), applyLabel, applyChips);
      }

      const footer = el('footer');
      const summary = el('div', 'summary');
      const cancel = el('button', 'btn', message('cancelButton')); cancel.type = 'button';
      const confirm = el('button', 'btn primary'); confirm.type = 'button';
      footer.append(summary, cancel, confirm);

      function choices() {
        return rows.filter(state => !multiple || state.selected).map(state => {
          const value = parsePrice(state.input.value);
          return { key: state.item.key, id: state.item.id, value, newPrice: value > 0 && value !== state.item.amount ? value : null };
        });
      }
      function update() {
        const chosen = choices();
        const invalid = rows.some(state => (!multiple || state.selected) && state.input.value.trim() !== '' && !(parsePrice(state.input.value) > 0));
        const repriced = chosen.filter(choice => choice.newPrice != null).length;
        summary.textContent = '';
        if (multiple) {
          const strong = el('strong', null, message('republishDialogSelected', { count: chosen.length, total: rows.length }));
          summary.append(strong);
          if (repriced) summary.append(' · ' + message('republishDialogRepriced', { count: repriced }));
          if (selectAll) { selectAll.checked = chosen.length === rows.length; selectAll.indeterminate = chosen.length > 0 && chosen.length < rows.length; }
        }
        if (options.estimate && chosen.length) {
          summary.append(el('br'), options.estimate(chosen.length) + ' ');
          if (options.configuration) {
            const link = el('a', null, message('configurationLink')); link.href = '#';
            link.addEventListener('click', event => { event.preventDefault(); void chrome.runtime.sendMessage({ type: 'republish:open-settings' }); });
            summary.append(link);
          }
        }
        confirm.textContent = multiple ? message('republishDialogConfirmMany', { count: chosen.length }) : message('confirmButton');
        confirm.disabled = invalid || !chosen.length;
      }

      let finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        document.removeEventListener('keydown', onKeyDown, true);
        host.remove();
        resolve(value);
      }
      function onKeyDown(event) {
        if (event.key === 'Escape') { event.stopPropagation(); finish(null); }
        else if (event.key === 'Enter' && !confirm.disabled && root.activeElement?.tagName === 'INPUT' && root.activeElement.type === 'text') { event.preventDefault(); confirm.click(); }
      }
      cancel.addEventListener('click', () => finish(null));
      confirm.addEventListener('click', () => finish(choices().map(({ key, id, newPrice }) => ({ key, id, newPrice }))));
      backdrop.addEventListener('mousedown', event => { if (event.target === backdrop) finish(null); });
      document.addEventListener('keydown', onKeyDown, true);

      dialog.append(header, ...(toolbar ? [toolbar] : []), list, footer);
      backdrop.append(dialog);
      root.append(style, backdrop);
      document.body.appendChild(host);
      update();
      (multiple ? confirm : rows[0]?.input || confirm).focus();
    });
  }

  Object.assign(NS, { showRepublishDialog, parsePrice });
})();
