// Scores a trade the way we've been judging them by hand:
// trade value first (what traders actually give), how often items trade,
// and red flags (projected RAP, barely traded, falling fast, fresh spikes,
// new or gift-card limiteds, seasonal items). Pure functions, no network.
var RTA_Analyzer = (() => {
  const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-US'));
  const pct = (x) => (x == null ? '—' : (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + '%');

  const CHRISTMAS = /\b(santa|christmas|xmas|festive|reindeer|elf|gingerbread|mistletoe|candy cane|holiday)\b/i;
  const HALLOWEEN = /\b(pumpkin|spooky|halloween|witch|haunted|jack-o)\b/i;

  // Penalty for holding an item with this flag, as a fraction of its value.
  const PENALTY = {
    projected: 0.10,
    barelyTraded: 0.10,
    slowTrader: 0.05,
    terribleDemand: 0.08,
    lowDemand: 0.05,
    fallingFast: 0.03,
    weekSpike: 0.04,
    newLimited: 0.04,
    massGiftCard: 0.02,
    seasonalOff: 0.05,
    seasonal: 0.02
  };

  function itemFlags(it, now) {
    const r = it.roti || {};
    const flags = [];
    const add = (key, sev, text) => flags.push({ key, sev, text });
    if (r.projected) add('projected', 'bad', `Projected: RAP ${r.projectedPct ? r.projectedPct + '% ' : ''}above real sales`);
    if (r.trades30 != null) {
      if (r.trades30 < 30) add('barelyTraded', 'bad', `Barely trades (${r.trades30} trades/30d)`);
      else if (r.trades30 < 120) add('slowTrader', 'warn', `Slow trader (${r.trades30} trades/30d)`);
    }
    if (r.demand === 'terrible') add('terribleDemand', 'bad', 'Terrible demand');
    else if (r.demand === 'low') add('lowDemand', 'bad', 'Low demand');
    if (r.trend6mo != null && r.trend6mo <= -50) add('fallingFast', 'warn', `Down ${Math.abs(r.trend6mo)}% (${r.trendLabel || '6 mo'})`);
    if (r.weekPct != null && r.weekPct >= 15) add('weekSpike', 'warn', `Jumped ${r.weekPct}% this week`);
    if (r.limitedSince) {
      const days = (now - new Date(r.limitedSince)) / 86400000;
      if (days >= 0 && days < 30) add('newLimited', 'warn', `New limited (${Math.round(days)} days) — price not settled`);
    }
    if (r.giftCard && (r.copies || 0) > 500000) add('massGiftCard', 'warn', `Gift card item, ${fmt(r.copies)} copies`);
    const name = it.name || r.name || '';
    const month = now.getMonth(); // 0 = Jan
    if (CHRISTMAS.test(name)) {
      if (month >= 1 && month <= 9) add('seasonalOff', 'bad', 'Christmas item out of season');
      else add('seasonal', 'warn', 'Christmas item — usually drops after the holidays');
    } else if (HALLOWEEN.test(name)) {
      if (month === 8 || month === 9) add('seasonal', 'warn', 'Halloween item — usually drops after Halloween');
      else add('seasonalOff', 'bad', 'Halloween item after Halloween');
    }
    return flags;
  }

  function itemMetrics(it, now) {
    const r = it.roti || {};
    const l = it.roli || null;
    const rap = r.rap != null ? r.rap : l ? l.rap : null;
    const paper = l && l.value > 0 ? l.value : rap; // what trade sites show
    let tv = r.rtv != null ? r.rtv : paper || 0;
    let tvNote = null;
    if (r.usdBased && r.salesAlone) {
      tv = r.salesAlone;
      tvNote = `Rotility's RTV (${fmt(r.rtv)}) is matched to dollar prices; using Robux sales (${fmt(r.salesAlone)})`;
    }
    const flags = itemFlags(it, now);
    const penalty = flags.reduce((s, f) => s + (PENALTY[f.key] || 0), 0);
    return {
      assetId: it.assetId,
      name: it.name || r.name || l?.name || 'Item ' + it.assetId,
      url: r.url || 'https://rotility.com/item/' + it.assetId,
      tv, tvNote, paper, rap,
      paperIsRap: !(l && l.value > 0),
      trades30: r.trades30, sales30: r.sales30, demand: r.demand,
      trend6mo: r.trend6mo, trendLabel: r.trendLabel, weekPct: r.weekPct,
      copies: r.copies, flags, penalty,
      missing: !it.roti
    };
  }

  function side(items, robux, robuxFactor, now) {
    const rows = items.map((i) => itemMetrics(i, now));
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
    const robuxValue = (robux || 0) * robuxFactor;
    const tv = sum('tv') + robuxValue;
    const tradesWeighted = rows.length
      ? rows.reduce((s, r) => s + (r.trades30 || 0) * (r.tv || 0), 0) / Math.max(1, sum('tv'))
      : 0;
    return {
      rows, robux: robux || 0, robuxValue,
      tv, paper: sum('paper') + robuxValue, rap: sum('rap') + robuxValue,
      trades: tradesWeighted
    };
  }

  function analyze(trade, now = new Date()) {
    // You pay the full Robux you add; you receive 70% of theirs (30% fee).
    const give = side(trade.give.items, trade.give.robux, 1, now);
    const get = side(trade.get.items, trade.get.robux, 0.7, now);
    const nGive = give.rows.length, nGet = get.rows.length;
    const type = nGive > nGet ? 'upgrade' : nGive < nGet ? 'downgrade' : 'even';

    const diff = (a, b) => (a > 0 ? (b - a) / a : null);
    const tvDiff = diff(give.tv, get.tv);
    const paperDiff = diff(give.paper, get.paper);
    const rapDiff = diff(give.rap, get.rap);

    const expected = type === 'downgrade' ? 0.05 : type === 'upgrade' ? -0.05 : 0;
    const flagCost = (s) => s.rows.reduce((acc, r) => acc + (s.tv > 0 ? (r.tv / s.tv) * r.penalty : 0), 0);
    const getPenalty = flagCost(get);
    const giveRelief = flagCost(give) * 0.5; // offloading problem items helps a bit
    const score = (tvDiff || 0) - expected - getPenalty + giveRelief;

    let verdict = 'Avoid';
    if (score >= 0.02) verdict = 'Good';
    else if (score >= -0.04) verdict = 'Fair';
    else if (score >= -0.10) verdict = 'Weak';

    const reasons = [];
    const ok = (text) => reasons.push({ sev: 'good', text });
    const warn = (text) => reasons.push({ sev: 'warn', text });
    const bad = (text) => reasons.push({ sev: 'bad', text });

    if (tvDiff != null) {
      if (type === 'downgrade') {
        if (tvDiff >= 0.05 && tvDiff <= 0.2) ok(`You get ${pct(tvDiff)} in trade value for downgrading (normal is +5–15%)`);
        else if (tvDiff > 0.2) ok(`You get ${pct(tvDiff)} in trade value — big win for a downgrade`);
        else if (tvDiff >= 0) warn(`Only ${pct(tvDiff)} for a downgrade — you'd usually get 5–15% extra`);
        else bad(`You lose ${pct(tvDiff)} in trade value while downgrading`);
      } else if (type === 'upgrade') {
        if (tvDiff >= 0) ok(`You gain ${pct(tvDiff)} in trade value on an upgrade`);
        else if (tvDiff >= -0.10) ok(`Overpay of ${pct(tvDiff)} — normal for an upgrade`);
        else bad(`Overpaying ${pct(tvDiff)} — more than the usual ~5–10% for an upgrade`);
      } else {
        if (tvDiff >= 0) ok(`Even swap: you gain ${pct(tvDiff)} in trade value`);
        else if (tvDiff >= -0.03) warn(`Even swap, about break-even (${pct(tvDiff)})`);
        else bad(`Even swap where you lose ${pct(tvDiff)} in trade value`);
      }
    }
    if (rapDiff != null && tvDiff != null && rapDiff - tvDiff > 0.10) {
      warn(`RAP says ${pct(rapDiff)} but trade value says ${pct(tvDiff)} — the RAP gain is misleading`);
    }
    if (paperDiff != null && tvDiff != null && paperDiff - tvDiff > 0.10) {
      warn(`Trade-site values say ${pct(paperDiff)} but real trade value is ${pct(tvDiff)}`);
    }
    if (give.trades > 0 && get.trades > 0) {
      if (get.trades >= give.trades * 1.5) ok(`What you get trades more often (~${fmt(get.trades)} vs ~${fmt(give.trades)} trades/30d)`);
      else if (get.trades <= give.trades * 0.5) warn(`What you get trades much less often (~${fmt(get.trades)} vs ~${fmt(give.trades)} trades/30d)`);
    }
    if (trade.get.robux) warn(`${fmt(trade.get.robux)} Robux offered = ${fmt(trade.get.robux * 0.7)} after the 30% fee`);
    for (const r of get.rows) for (const f of r.flags) (f.sev === 'bad' ? bad : warn)(`${r.name}: ${f.text}`);
    for (const r of give.rows) {
      const worst = r.flags.find((f) => f.sev === 'bad') || r.flags.find((f) => f.key === 'fallingFast');
      if (worst) ok(`Gets rid of ${r.name} (${worst.text.toLowerCase()})`);
    }
    const missing = [...give.rows, ...get.rows].filter((r) => r.missing).map((r) => r.name);
    if (missing.length) warn(`No Rotility data for: ${missing.join(', ')} — scored with RAP only`);

    return { type, verdict, score, tvDiff, paperDiff, rapDiff, give, get, reasons };
  }

  return { analyze, fmt, pct };
})();
