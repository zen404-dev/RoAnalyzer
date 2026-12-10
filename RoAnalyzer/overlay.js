// Adds values straight onto Roblox's trade page (like value-checker extensions do):
//  - under each item card: its Rolimons value, linking to the item on Rolimons
//  - under "Total Value:": the side's value total, and +RAP / +Value boxes
//  - on the trade list (left column): a bar with what you give / get in value
// Read-only: it reads trade lists and trades from trades.roblox.com the same way
// Roblox's own page does. It never sends, accepts or edits trades and never reads
// your login cookie (the browser attaches it to Roblox's requests by itself).
(() => {
  const S = globalThis.RTA_Shared;
  const opt = RTA_Settings.get;
  if (!S) return;
  const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-US'));
  const BLUE = '#3d9bff';

  const style = document.createElement('style');
  style.className = 'rta-ov';
  style.textContent = `
  .rta-ov { font-family: inherit; }
  .rta-ov.rta-val { display:flex; align-items:center; gap:4px; font-weight:700; font-size:14px; line-height:1.4; color:${BLUE}; margin-top:1px; text-decoration:none; }
  .rta-ov.rta-val.rta-onpic { position:absolute; top:6px; left:6px; z-index:2; margin:0; font-size:12px; padding:1px 6px 1px 2px; border-radius:5px; background:rgba(15,16,20,.85); }
  .rta-ov.rta-val.rta-inline { display:inline-flex; margin:0 0 0 10px; vertical-align:middle; }
  a.rta-ov.rta-val:hover { text-decoration:underline; color:${BLUE}; }
  .rta-ov .rta-tag { display:inline-grid; place-items:center; width:15px; height:15px; border-radius:4px; background:${BLUE}; color:#fff; font-size:10px; font-weight:800; line-height:1; }
  .rta-ov .rta-p { font-size:10px; font-weight:800; color:#fff; background:#f6465d; border-radius:3px; padding:0 4px; margin-left:2px; }
  .rta-ov.rta-total { display:flex; justify-content:flex-end; align-items:center; gap:6px; font-weight:800; font-size:18px; color:${BLUE}; margin:0 0 6px; }
  .rta-ov.rta-total .rta-tag { width:18px; height:18px; font-size:12px; }
  .rta-ov.rta-diffs { display:flex; gap:12px; margin:6px 0 12px; }
  .rta-ov .rta-box { flex:1; display:flex; justify-content:center; align-items:center; gap:8px; padding:5px 8px; border-radius:4px;
    background:rgba(255,255,255,.08); font-weight:700; font-size:17px; color:#fff; }
  .rta-ov .rta-up { color:#00b06f; } .rta-ov .rta-down { color:#f6465d; } .rta-ov .rta-even { color:#9aa0ad; }
  .rta-ov.rta-bar { contain: layout paint; position:absolute; right:10px; bottom:10px; display:flex; align-items:stretch; gap:5px; pointer-events:none;
    font-weight:600; font-size:13px; line-height:1.3; color:#fff; text-align:right; }
  .rta-ov .rta-strip { width:12px; border-radius:2px; background:#5a6070; }
  .rta-ov .rta-strip.up { background:#00b06f; } .rta-ov .rta-strip.down { background:#f6465d; }
  .rta-ov .rta-load { color:#9aa0ad; }
  `;
  (document.head || document.documentElement).appendChild(style);

  // ---- values: Rolimons value -> Rolimons RAP -> RAP Roblox sent with the trade ----
  const roli = new Map(); // assetId -> {rap, value, name, projected} | null
  async function loadValues(ids) {
    const need = [...new Set(ids.map(String))].filter((id) => !roli.has(id));
    if (!need.length) return;
    const got = await S.send({ type: 'rolimons', ids: need }).catch(() => null);
    if (got) for (const id of need) roli.set(id, got[id] || null);
  }
  const R = (it) => roli.get(String(it.assetId));
  // Items Rolimons doesn't list (often new limiteds): ask Rotility, one page per such item.
  const roti = new Map(); // assetId -> {rtv, rap} | null
  async function loadMissing(items) {
    const need = [...new Set(items.filter((i) => !(valOf(i) > 0)).map((i) => String(i.assetId)))].filter((id) => !roti.has(id));
    await Promise.all(need.map((id) => S.send({ type: 'rotility', id })
      .then((html) => { const p = RTA_Parser.parseRotility(html, id); roti.set(id, p && (p.rtv || p.rap) ? { rtv: p.rtv, rap: p.rap } : null); })
      .catch(() => roti.set(id, null))));
  }
  const T = (it) => roti.get(String(it.assetId));
  const valOf = (it) => { const r = R(it), q = T(it); return r && r.value > 0 ? r.value : r && r.rap > 0 ? r.rap : it.rap > 0 ? it.rap : q ? q.rtv || q.rap : null; };
  const srcOf = (it) => { const r = R(it); return r && r.value > 0 ? 'Rolimons value' : r && r.rap > 0 ? 'No Rolimons value, showing RAP' : it.rap > 0 ? 'RAP' : T(it) && T(it).rtv ? 'Rotility trade value (not on Rolimons)' : 'RAP from Rotility (not on Rolimons)'; };
  const rapOf = (it) => (it.rap != null ? it.rap : R(it) ? R(it).rap : null);
  const robuxVal = (side) => (side.robux || 0) * (opt('postTax') ? 0.7 : 1);
  const total = (side, f) => side.items.reduce((t, i) => t + (f(i) || 0), 0) + robuxVal(side);

  function el(tag, cls, html) { const e = document.createElement(tag); e.className = 'rta-ov ' + cls; if (html != null) e.innerHTML = html; return e; }
  function diffBox(label, give, get) {
    const d = get - give, p = give ? Math.round((d / give) * 100) : 0;
    const cls = d > 0 ? 'rta-up' : d < 0 ? 'rta-down' : 'rta-even';
    return `<div class="rta-box"><span class="${cls}">${d > 0 ? '▲' : d < 0 ? '▼' : '■'}</span>${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))} ${label} (${p >= 0 ? '+' : ''}${p}%)</div>`;
  }
  const ours = (n) => { const e = n.nodeType === 1 ? n : n.parentElement; return e && e.closest('.rta-ov, #rta-host'); };
  const ownText = (e) => { let s = ''; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!ours(w.currentNode)) s += w.currentNode.nodeValue + ' '; return s; };

  // One walk of the page per pass; every lookup in that pass reuses it.
  let snap = null;
  function snapshot() {
    if (snap) return snap;
    snap = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && (n.parentElement.closest('.rta-ov, #rta-host, script, style')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    while (w.nextNode()) { const s = w.currentNode.nodeValue.trim(); if (s) snap.push([w.currentNode, s]); }
    return snap;
  }
  const textNodes = (re) => snapshot().filter(([, s]) => re.test(s)).map(([n]) => n);

  // ---- 1 + 2: the open trade ----
  function findCardName(item, used) {
    const name = (item.name || (R(item) || {}).name || '').toLowerCase();
    if (!name) return null;
    for (const [n, raw] of snapshot()) {
      if (used.has(n)) continue;
      const s = raw.toLowerCase();
      const cut = s.replace(/(\.\.\.|…)$/, '').trim();
      if (s === name || (cut !== s && cut.length > 3 && name.startsWith(cut))) return n;
    }
    return null;
  }

  // The card: closest ancestor holding a picture, else one holding a number (its RAP).
  function cardOf(node) {
    let e = node.parentElement;
    for (let i = 0; i < 6 && e && e !== document.body; i++, e = e.parentElement) {
      if (e.querySelector('img, thumbnail-2d, .thumbnail-2d-container')) return e;
    }
    e = node.parentElement;
    for (let i = 0; i < 5 && e && e !== document.body; i++, e = e.parentElement) {
      if (/\d{2,}/.test(ownText(e).replace(node.nodeValue, ''))) return e;
    }
    return node.parentElement;
  }

  function clearTrade() { document.querySelectorAll('.rta-val, .rta-total, .rta-diffs').forEach((e) => e.remove()); }

  // Trade builder (/users/<id>/trade): item cards in both inventories and in
  // Your Offer / Your Request, matched by name to ids Roblox's inventory sent.
  function screenCards(used) {
    if (!/\/trade/i.test(location.pathname) || !S.nameToId.size) return [];
    const names = [...S.nameToId.keys()];
    const out = [];
    for (const [n, raw] of snapshot()) {
      if (used.has(n) || raw.length > 120) continue;
      const s = raw.toLowerCase();
      let id = S.nameToId.get(s);
      if (!id) {
        const cut = s.replace(/(\.\.\.|…)$/, '').trim();
        if (cut === s || cut.length < 4) continue;
        const hits = names.filter((k) => k.startsWith(cut));
        if (hits.length !== 1) continue; // ambiguous short name: skip rather than guess
        id = S.nameToId.get(hits[0]);
      }
      used.add(n);
      out.push([n, { assetId: id }]);
    }
    return out;
  }

  async function decorateTrade() {
    const t = S.current();
    if (!opt('tradeValues')) return clearTrade();
    const used = new Set();
    const pairs = [];
    if (t) {
      await loadValues([...t.give.items, ...t.get.items].map((i) => i.assetId));
      for (const item of [...t.give.items, ...t.get.items]) {
        const n = findCardName(item, used);
        if (n) { used.add(n); pairs.push([n, item]); }
      }
    }
    const extra = screenCards(used);
    if (extra.length) { await loadValues(extra.map(([, i]) => i.assetId)); pairs.push(...extra); }
    if (!t && !pairs.length) return clearTrade();
    await loadMissing(pairs.map(([, i]) => i));

    const seen = new Set();
    for (const [nameNode, item] of pairs) {
      if (!nameNode.isConnected) continue;
      const card = cardOf(nameNode);
      if (seen.has(card)) continue;
      seen.add(card);
      const r = R(item);
      const sig = [item.assetId, valOf(item), opt('flagProjected'), opt('itemLinks')].join('|');
      const existing = card.querySelectorAll('.rta-val');
      if (existing.length === 1 && existing[0].dataset.sig === sig) continue;
      existing.forEach((x) => x.remove());
      if (!(valOf(item) > 0)) continue; // no value anywhere: show nothing rather than a guess
      const proj = opt('flagProjected') && r && r.projected ? '<span class="rta-p" title="Projected: RAP is inflated above real sales">P</span>' : '';
      const v = el(opt('itemLinks') ? 'a' : 'div', 'rta-val', `<span class="rta-tag">V</span>${fmt(valOf(item))}${proj}`);
      v.dataset.sig = sig;
      if (opt('itemLinks')) { v.href = 'https://www.rolimons.com/item/' + item.assetId; v.target = '_blank'; v.rel = 'noopener'; }
      v.title = srcOf(item);
      // Big inventory tiles clip anything below the name: sit on the picture instead.
      const pic = card.querySelector('img, thumbnail-2d, .thumbnail-2d-container');
      const box = pic && (pic.tagName === 'IMG' ? pic.parentElement : pic);
      if (box && box.getBoundingClientRect().width >= 80) {
        if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
        v.classList.add('rta-onpic'); box.appendChild(v);
      } else {
        // Offer / Request rows: right next to the Robux price, not under it.
        const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
        let price = null;
        while (w.nextNode()) if (!ours(w.currentNode) && /^[\d,]{2,}$/.test(w.currentNode.nodeValue.trim())) { price = w.currentNode.parentElement; break; }
        if (price) { v.classList.add('rta-inline'); price.style.whiteSpace = 'nowrap'; price.appendChild(v); } else card.appendChild(v);
      }
    }

    // Totals + gain boxes under each "Total Value:" (first = give, second = get).
    if (!t) return;
    const sides = [t.give, t.get];
    const key = [[...t.give.items, ...t.get.items].map((i) => i.assetId).join(','), opt('gainBoxes'), opt('postTax')].join('|');
    textNodes(/^total value:?$/i).slice(0, 2).forEach((n, i) => {
      let row = n.parentElement;
      while (row.parentElement && row.parentElement !== document.body && ownText(row.parentElement).trim().length < 60) row = row.parentElement;
      let next = row.nextElementSibling;
      const old = [];
      while (next && next.classList.contains('rta-ov')) { old.push(next); next = next.nextElementSibling; }
      if (old.length && old[0].dataset.key === key) return;
      old.forEach((o) => o.remove());
      const add = [el('div', 'rta-total', `<span class="rta-tag">V</span>${fmt(total(sides[i], valOf))}`)];
      if (i === 0 && opt('gainBoxes')) {
        add.push(el('div', 'rta-diffs', diffBox('RAP', total(t.give, rapOf), total(t.get, rapOf)) + diffBox('Value', total(t.give, valOf), total(t.get, valOf))));
      }
      add.forEach((f) => (f.dataset.key = key));
      row.after(...add);
    });
  }

  // ---- 3: bars on the trade list ----
  const listOrder = []; // [{id, names:[lowercase]}]
  const tradeVals = new Map(); // tradeId -> Promise<{give,get}|null>
  const LIST_RE = /\/trades\/(inbound|outbound|completed|inactive)/i;

  function learnList(data) {
    for (const tr of (data && Array.isArray(data.data) ? data.data : [])) {
      if (!tr || !/^\d{1,20}$/.test(String(tr.id)) || listOrder.some((x) => x.id === tr.id)) continue; // ids go into request URLs
      const u = tr.user || tr.tradePartner || {};
      listOrder.push({ id: tr.id, names: [u.name, u.displayName].filter((s) => typeof s === 'string' && s).map((s) => s.toLowerCase()) });
    }
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || !e.data.__rta || !LIST_RE.test(e.data.url)) return;
    learnList(e.data.data);
    schedule();
  });

  // If Roblox's own list request was missed, ask for the lists once ourselves.
  let fetchedLists = false;
  async function fetchLists() {
    if (fetchedLists) return;
    fetchedLists = true;
    for (const kind of ['Inbound', 'Outbound', 'Completed', 'Inactive']) {
      try {
        const res = await fetch(`https://trades.roblox.com/v1/trades/${kind}?limit=100&sortOrder=Desc`, { credentials: 'include' });
        if (res.ok) learnList(await res.json());
      } catch (_) { /* skip */ }
    }
    schedule();
  }

  // Small queue so a long list doesn't hammer Roblox (it rate-limits trades).
  const queue = [];
  let active = 0;
  function pump() {
    while (active < 2 && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => { active--; setTimeout(pump, 300); });
    }
  }
  async function getTrade(id) {
    for (const v of ['v1', 'v2']) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(`https://trades.roblox.com/${v}/trades/${id}`, { credentials: 'include' });
        if (res.status === 429) { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
        if (res.ok) return res.json();
        break;
      }
    }
    return null;
  }
  // A sent trade's items never change (a counter is a new trade), so each trade is
  // fetched once and remembered on this computer: later visits cost no requests.
  const local = globalThis.chrome && chrome.storage && chrome.storage.local;
  const KEY = 'tradeCache';
  let diskCache = null;
  function loadDisk() {
    if (!diskCache) diskCache = new Promise((r) => (local ? (() => { try { local.get(KEY, (v) => r((v && v[KEY]) || {})); } catch (_) { r({}); } })() : r({})));
    return diskCache;
  }
  let saveTimer = null;
  async function remember(id, t) {
    const c = await loadDisk();
    const slim = (s) => ({ robux: s.robux, items: s.items.map((i) => ({ assetId: i.assetId, rap: i.rap })) });
    c[id] = { at: Date.now(), give: slim(t.give), get: slim(t.get) };
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const ids = Object.keys(c);
      if (ids.length > 400) ids.sort((a, b) => c[a].at - c[b].at).slice(0, ids.length - 400).forEach((k) => delete c[k]);
      // try: after RoAnalyzer is reloaded or updated, this old copy in an open tab can no longer save.
      if (local) { try { local.set({ [KEY]: c }); } catch (_) {} }
    }, 1000);
  }

  function tradeValues(id) {
    if (!tradeVals.has(id)) {
      tradeVals.set(id, new Promise((resolve) => {
        const finish = async (t) => {
          await loadValues([...t.give.items, ...t.get.items].map((i) => i.assetId));
          resolve({ t, give: () => total(t.give, valOf), get: () => total(t.get, valOf) });
        };
        loadDisk().then((c) => {
          if (c[id]) return finish(c[id]); // remembered: no request to Roblox
          queue.push(async () => {
          try {
            const d = await getTrade(id);
            const t = d && S.tradeFromApi(d);
            if (!t) { tradeVals.delete(id); return resolve(null); }
            remember(id, t);
            S.learnNames(t.give.items); S.learnNames(t.get.items);
            await finish(t);
          } catch (_) { tradeVals.delete(id); resolve(null); }
          });
          pump();
        });
      }));
    }
    return tradeVals.get(id);
  }

  const DATE = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/;
  function decorateList() {
    if (!opt('listBars')) { document.querySelectorAll('.rta-bar').forEach((e) => e.remove()); return; }
    const dates = textNodes(DATE);
    if (!dates.length) return;
    if (!listOrder.length) { setTimeout(fetchLists, 1500); return; }
    const used = new Set();
    for (const dn of dates) {
      let row = null, match = null;
      for (let i = 0, r = dn.parentElement; i < 5 && r && r !== document.body; i++, r = r.parentElement) {
        const txt = r.textContent.toLowerCase(); // our bar holds only numbers, so names/dates are unaffected
        let best = 0; // longest name wins, so "grape" doesn't grab "grape287"'s row
        for (const x of listOrder) {
          if (used.has(x.id)) continue;
          for (const nm of x.names) if (nm.length > best && txt.includes(nm)) { best = nm.length; match = x; }
        }
        if (match) { row = r; break; }
      }
      if (!match) { if (!fetchedLists) setTimeout(fetchLists, 1500); continue; }
      used.add(match.id);
      // Widen to the whole row: the biggest ancestor that still holds just this one date.
      while (row.parentElement && row.parentElement !== document.body &&
        (row.parentElement.textContent.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/g) || []).length === 1) row = row.parentElement;
      const sig = match.id + '|' + opt('postTax');
      const old = row.querySelector(':scope > .rta-bar');
      if (old && old.dataset.sig === sig) continue;
      if (old) old.remove();
      if (!row.style.position && getComputedStyle(row).position === 'static') row.style.position = 'relative';
      const bar = el('div', 'rta-bar', '<div class="rta-strip"></div><div class="rta-load">…</div>');
      bar.dataset.sig = sig;
      row.appendChild(bar);
      tradeValues(match.id).then((v) => {
        if (!bar.isConnected) return;
        if (!v) { bar.remove(); return; }
        const give = v.give(), get = v.get();
        bar.innerHTML = `<div class="rta-strip ${get > give ? 'up' : get < give ? 'down' : ''}"></div><div>${fmt(give)}<br>${fmt(get)}</div>`;
        bar.title = `You give ${fmt(give)} · you get ${fmt(get)} (value)`;
      });
    }
  }

  // ---- 4: win/loss from your last 25 completed trades ----
  let pnlRun = 0;
  async function winLoss() {
    const run = ++pnlRun;
    if (!opt('winLoss') || !S.panel.setPnl) return S.panel.setPnl && S.panel.setPnl(null);
    let list;
    try {
      const res = await fetch('https://trades.roblox.com/v1/trades/Completed?limit=25&sortOrder=Desc', { credentials: 'include' });
      if (!res.ok) return;
      const d = (await res.json()).data;
      list = (Array.isArray(d) ? d : []).filter((tr) => tr && /^\d{1,20}$/.test(String(tr.id))).reverse(); // oldest first
    } catch (_) { return; }
    const vals = await Promise.all(list.map((tr) => tradeValues(tr.id)));
    if (run !== pnlRun) return;
    let gave = 0, got = 0, cum = 0, n = 0;
    const points = [], trades = [];
    vals.forEach((v, i) => {
      if (!v) return;
      const g = v.give(), r = v.get(), u = list[i].user || {};
      gave += g; got += r; cum += r - g; n++;
      points.push(cum);
      trades.push({ id: list[i].id, user: u.displayName || u.name, created: list[i].created, give: g, get: r });
    });
    S.panel.setPnl(n ? { points, trades, n, gave, got, total: got - gave, pct: gave ? (got - gave) / gave : 0 } : null);
  }

  // ---- run on page changes ----
  // Waits for a quiet moment: not while you scroll, and only when the browser is idle.
  let timer = null, busy = false, lastScroll = 0;
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true, capture: true });
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
  function schedule() { clearTimeout(timer); timer = setTimeout(() => idle(tick, { timeout: 1500 }), 450); }
  async function tick() {
    if (busy || performance.now() - lastScroll < 250) return schedule();
    busy = true;
    snap = null;
    try { decorateList(); await decorateTrade(); } catch (_) { /* never break the page */ } finally { busy = false; snap = null; }
  }
  // React only to real page changes: not our own additions, not Roblox's chat window.
  new MutationObserver((muts) => {
    const skip = muts.every((m) => ours(m.target) || (m.target.closest && m.target.closest('#chat-container, [class*="chat-container" i]')) ||
      ([...m.addedNodes, ...m.removedNodes].length && [...m.addedNodes, ...m.removedNodes].every((n) => n.classList && n.classList.contains('rta-ov'))));
    if (!skip) schedule();
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('message', (e) => { if (e.data && e.data.__rta) schedule(); });
  let lastPnlKey = '';
  RTA_Settings.onChange(() => {
    document.querySelectorAll('.rta-bar').forEach((e) => e.remove()); clearTrade(); schedule();
    const k = opt('winLoss') + '|' + opt('postTax');
    if (k !== lastPnlKey) { lastPnlKey = k; winLoss(); }
  });
  RTA_Settings.ready.then(() => { lastPnlKey = opt('winLoss') + '|' + opt('postTax'); schedule(); setTimeout(winLoss, 1500); });
})();
