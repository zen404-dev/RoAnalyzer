// Ties it together on Roblox's trade pages:
// 1. Learns the exact items of the trade you open (from Roblox's own API
//    responses, passed along by inject.js) and item names -> ids from inventories.
// 2. Also reads the "Your Offer / Your Request" sections on screen, so it
//    follows counters and the trade builder as you add or remove items.
// 3. Fetches values, scores the trade and draws the panel.
(() => {
  const runtime = globalThis.RTA_RUNTIME || (globalThis.chrome && chrome.runtime);
  const nameToId = new Map();   // lowercased item name -> asset id
  let lastApiTrade = null;      // { give, get } from the trade API
  let lastKey = '';
  let timer = null;

  const panel = RTA_Panel.create(() => run(true));
  const showPanel = () => { panel.host.style.display = RTA_Settings.get('panel') ? '' : 'none'; };
  showPanel();
  RTA_Settings.ready.then(showPanel);
  RTA_Settings.onChange(showPanel);

  function send(msg) {
    return new Promise((resolve, reject) => {
      const STALE = 'RoAnalyzer was updated. Refresh this page.';
      try {
        runtime.sendMessage(msg, (res) => {
          const err = globalThis.chrome && chrome.runtime && chrome.runtime.lastError;
          if (err) return reject(new Error(/context invalidated/i.test(err.message) ? STALE : err.message));
          if (!res) return reject(new Error('no response'));
          res.ok ? resolve(res.value) : reject(new Error(res.error));
        });
      } catch (_) { reject(new Error(STALE)); }
    });
  }

  function myUserId() {
    const meta = document.querySelector('meta[name="user-data"]');
    return meta && (meta.dataset.userid || meta.getAttribute('data-userid'));
  }

  // --- Roblox API responses -------------------------------------------------
  function offerFrom(o) {
    if (!o) return null;
    const assets = o.userAssets || o.items || [];
    return {
      userId: o.user && o.user.id,
      robux: Number.isFinite(o.robux) && o.robux > 0 ? o.robux : 0,
      // Only well-formed numbers get through: ids end up in web addresses.
      items: assets.map((a) => ({
        assetId: String(a.assetId || (a.itemTarget && a.itemTarget.targetId) || ''),
        name: typeof (a.name || a.itemName) === 'string' ? (a.name || a.itemName).slice(0, 200) : null,
        rap: Number.isFinite(a.recentAveragePrice) ? a.recentAveragePrice : null
      })).filter((a) => /^\d{1,20}$/.test(a.assetId))
    };
  }

  function tradeFromApi(d) {
    let sides = [];
    if (Array.isArray(d.offers)) sides = d.offers.map(offerFrom);
    else if (d.participantAOffer || d.participantBOffer) sides = [offerFrom(d.participantAOffer), offerFrom(d.participantBOffer)];
    sides = sides.filter(Boolean);
    if (sides.length !== 2) return null;
    const me = myUserId();
    let mine = sides.findIndex((s) => me && String(s.userId) === String(me));
    if (mine < 0) mine = 0; // Roblox lists your own offer first
    return { give: sides[mine], get: sides[1 - mine] };
  }

  function learnNames(items) {
    for (const it of items || []) {
      const id = it.assetId || (it.itemTarget && it.itemTarget.targetId);
      const name = it.name || it.itemName || it.assetName;
      if (id && name) nameToId.set(String(name).trim().toLowerCase(), String(id));
    }
  }

  // Shared with overlay.js (same isolated world).
  globalThis.RTA_Shared = { panel, send, tradeFromApi, learnNames, nameToId, current: () => lastApiTrade };

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || !e.data.__rta) return;
    const { url, data } = e.data;
    if (!data) return;
    if (/\/trades\/(inbound|outbound|completed|inactive)/i.test(url)) return; // overlay.js handles lists
    if (/\/trades\/\d+/.test(url)) {
      const t = tradeFromApi(data);
      if (t) {
        learnNames(t.give.items);
        learnNames(t.get.items);
        lastApiTrade = t;
        schedule();
      }
    } else {
      learnNames(data.data || data.items || []);
      schedule();
    }
  });

  // --- What's on screen -------------------------------------------------------
  const GIVE = /^(your offer|items you will give|items you gave)$/i;
  const GET = /^(your request|items you will receive|items you received)$/i;
  const STOP = /(inventory|^total value)/i;

  function tradeFromScreen() {
    if (!nameToId.size) return null;
    const out = { give: { items: [], robux: 0 }, get: { items: [], robux: 0 } };
    let side = null;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const s = walker.currentNode.nodeValue.trim();
      if (!s) continue;
      if (GIVE.test(s)) { side = 'give'; continue; }
      if (GET.test(s)) { side = 'get'; continue; }
      if (STOP.test(s)) { side = null; continue; }
      if (!side) continue;
      const id = nameToId.get(s.toLowerCase());
      if (id) out[side].items.push({ assetId: id, name: s });
    }
    if (!out.give.items.length && !out.get.items.length) return null;
    // Keep Robux from the API trade if it's the same trade on screen.
    if (lastApiTrade) {
      const ids = (x) => x.items.map((i) => i.assetId).sort().join(',');
      if (ids(out.give) === ids(lastApiTrade.give) && ids(out.get) === ids(lastApiTrade.get)) return lastApiTrade;
    }
    return out;
  }

  // --- Values + scoring ---------------------------------------------------------
  const itemCache = new Map(); // assetId -> Promise<roti|null>

  function rotility(id) {
    if (!itemCache.has(id)) {
      itemCache.set(id, send({ type: 'rotility', id })
        .then((html) => RTA_Parser.parseRotility(html, id))
        .catch(() => { itemCache.delete(id); return null; }));
    }
    return itemCache.get(id);
  }

  async function run(force) {
    const trade = tradeFromScreen() || lastApiTrade;
    if (!trade) return panel.showEmpty('Open a trade (or start one) to analyze it.');
    const key = JSON.stringify([trade.give, trade.get].map((s) => [s.items.map((i) => i.assetId), s.robux]));
    if (key === lastKey && !force) return;
    lastKey = key;
    if (force) itemCache.clear();

    const all = [...trade.give.items, ...trade.get.items];
    if (!all.length) return panel.showEmpty('No items in this trade yet.');
    panel.showLoading(new Set(all.map((i) => i.assetId)).size);

    try {
      const ids = [...new Set(all.map((i) => i.assetId))];
      const [roli, ...rotiList] = await Promise.all([
        send({ type: 'rolimons', ids }).catch(() => ({})),
        ...ids.map(rotility)
      ]);
      const roti = Object.fromEntries(ids.map((id, i) => [id, rotiList[i]]));
      const enrich = (s) => ({
        robux: s.robux,
        items: s.items.map((i) => ({ ...i, roti: roti[i.assetId], roli: roli[i.assetId] || null }))
      });
      if (key !== lastKey) return; // trade changed while loading
      panel.render(RTA_Analyzer.analyze({ give: enrich(trade.give), get: enrich(trade.get) }));
    } catch (err) {
      panel.showError(err.message);
    }
  }

  // Re-check after the page settles, never mid-scroll, and only when the browser is idle.
  let lastScroll = 0;
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true, capture: true });
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => idle(() => (performance.now() - lastScroll < 250 ? schedule() : run(false)), { timeout: 1500 }), 500);
  }

  // React only to real page changes: not our own additions, not Roblox's chat window.
  const IGNORE = '.rta-ov, #rta-host, #chat-container, [class*="chat-container" i]';
  const isOurs = (n) => n.nodeType === 1 && n.classList.contains('rta-ov');
  new MutationObserver((muts) => {
    if (muts.every((m) => (m.target.closest && m.target.closest(IGNORE)) || panel.host.contains(m.target) ||
      ([...m.addedNodes, ...m.removedNodes].length && [...m.addedNodes, ...m.removedNodes].every(isOurs)))) return;
    schedule();
  }).observe(document.body, { childList: true, subtree: true });

  schedule();
})();
