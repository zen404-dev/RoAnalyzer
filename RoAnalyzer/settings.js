// Settings shared by the page scripts and the toolbar popup.
// Stored in chrome.storage.sync; falls back to defaults where that's missing (test page).
var RTA_Settings = (() => {
  const DEFAULTS = {
    panel: true,          // RoAnalyzer score panel
    tradeValues: true,    // values under items in the trade window
    gainBoxes: true,      // +RAP / +Value boxes
    listBars: true,       // bars on trade lists
    flagProjected: true,  // "P" tag on projected items
    itemLinks: true,      // value links to the item's Rolimons page
    postTax: false,       // count Robux in trades at 70% (after Roblox's fee)
    winLoss: true,        // win/loss chart from recent completed trades
    panelEverywhere: true // small panel with Drops/Events on non-trade pages
  };
  const LABELS = {
    values: { title: 'Values', keys: { tradeValues: ['Values on trade window', 'Rolimons value under every item in trades and the trade builder.'],
      gainBoxes: ['RAP / Value gain boxes', 'Shows how much RAP and value you gain or lose.'],
      listBars: ['Values on trade lists', 'Bar next to each trade: what you give vs. get.'] } },
    analysis: { title: 'Analysis', keys: { panel: ['RoAnalyzer panel', 'Verdict, trade value (Rotility), demand and flags.'],
      winLoss: ['Win/loss stats', 'Chart + % in the panel from your last 25 completed trades.'],
      panelEverywhere: ['Drops & Events on every page', 'Panel (starts minimized) with new limiteds and events on all Roblox pages.'] } },
    flags: { title: 'Item flags', keys: { flagProjected: ['Flag projected items', 'Red P next to items with inflated RAP.'] } },
    other: { title: 'Other', keys: { itemLinks: ['Item profile links', 'Click a value to open the item on Rolimons.'],
      postTax: ['Post-tax Robux value', 'Count Robux in trades at 70% in totals and bars.'] } }
  };

  const store = globalThis.chrome && chrome.storage && chrome.storage.sync;
  let current = { ...DEFAULTS };
  const listeners = [];

  const ready = new Promise((resolve) => {
    if (!store) return resolve(current);
    try { store.get(DEFAULTS, (v) => { current = { ...DEFAULTS, ...v }; resolve(current); }); } catch (_) { resolve(current); }
  });
  if (store) chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const k in changes) current[k] = changes[k].newValue;
    listeners.forEach((f) => f(current));
  });

  return {
    DEFAULTS, LABELS, ready,
    get: (k) => current[k],
    set: (k, v) => { current[k] = v; if (store) { try { store.set({ [k]: v }); } catch (_) {} } listeners.forEach((f) => f(current)); },
    onChange: (f) => listeners.push(f)
  };
})();
