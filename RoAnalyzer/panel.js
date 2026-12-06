// The floating panel. Lives in a shadow root so Roblox's CSS can't touch it.
// Look: dense dark trading terminal (near-black, thin borders, blue values,
// green/red deltas, blue accent tabs and pills, icon tiles on each row).
var RTA_Panel = (() => {
  const { fmt, pct } = RTA_Analyzer;

  const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .panel {
    --bg: #0b0c0f; --surface: #101115; --row: #14151a; --row-h: #191b21; --line: #1f2129; --line-2: #2a2d37;
    --text: #eceef2; --muted: #7c8190; --dim: #555a66;
    --green: #2ad687; --red: #f6465d; --yellow: #f0b90b; --gold: #3d9bff;
    --blue: #5b7cff; --blue-bg: rgba(91,124,255,.14);
    position: fixed; top: 84px; right: 16px; width: min(392px, calc(100vw - 32px)); max-height: calc(100vh - 110px);
    display: flex; flex-direction: column; z-index: 2147483000;
    font: 12px/1.35 "Builder Sans", "BuilderSans", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--text);
    background: var(--bg); border: 1px solid var(--line-2); border-radius: 10px;
    box-shadow: 0 18px 48px rgba(0,0,0,.6); overflow: hidden;
    font-variant-numeric: tabular-nums;
    contain: layout paint style; /* fixed + contained: the page scrolling never repaints it. No forced GPU layer, which made text blurry */
    -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
  }
  .panel.min .tabs, .panel.min .body, .panel.min .support { display: none; }
  .head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 12px; cursor: move;
    background: var(--surface); border-bottom: 1px solid var(--line); user-select: none; }
  .logo { width: 22px; height: 22px; flex: none; display: block; }
  .logo svg { width: 100%; height: 100%; display: block; }
  .title { font-weight: 700; font-size: 14px; letter-spacing: .1px; }
  .grow { flex: 1; }
  .pnl { display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px 2px 5px; border-radius: 6px;
    background: var(--row); border: 1px solid var(--line); font-weight: 700; font-size: 11.5px; cursor: default; }
  .pnl[hidden] { display: none; }
  .pnl { cursor: pointer; } .pnl:hover { border-color: var(--line-2); background: var(--row-h); }
  .tab[hidden], .tabs[hidden] { display: none; }
  .hchart { width: 100%; height: 80px; display: block; }
  .hsum { display: flex; justify-content: space-between; margin-top: 6px; color: var(--muted); font-size: 11px; }
  .hsum b { color: var(--text); }
  .hrow { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  .hrow:hover { background: var(--row); }
  .hmain { flex: 1; min-width: 0; }
  .hname { font-weight: 700; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hsub { color: var(--muted); font-size: 11px; margin-top: 1px; }
  .hd { font-weight: 800; font-size: 13px; text-align: right; white-space: nowrap; }
  .hd small { display: block; font-size: 10.5px; font-weight: 600; opacity: .8; }
  .pnl svg { width: 54px; height: 18px; display: block; }
  .pill { font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; background: var(--blue-bg); color: #9fb2ff; }
  .icon { all: unset; cursor: pointer; width: 26px; height: 26px; display: grid; place-items: center;
    border-radius: 6px; color: var(--muted); border: 1px solid var(--line); font-size: 13px; }
  .icon:hover { color: var(--text); background: var(--row-h); }
  .tabs { display: flex; gap: 4px; padding: 8px 10px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .tab { all: unset; cursor: pointer; padding: 4px 8px; border-radius: 6px; color: var(--muted); font-weight: 600; font-size: 12px; }
  .tab:hover { color: var(--text); }
  .tab.on { color: #9fb2ff; background: var(--blue-bg); }
  .tab .n { color: var(--dim); font-weight: 600; margin-left: 4px; }
  .tab.on .n { color: #7d92ee; }
  .body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; }
  /* resize handles on every side and corner */
  .rz { position: absolute; z-index: 5; }
  .rz.n, .rz.s { left: 8px; right: 8px; height: 6px; cursor: ns-resize; }
  .rz.e, .rz.w { top: 8px; bottom: 8px; width: 6px; cursor: ew-resize; }
  .rz.n { top: 0; } .rz.s { bottom: 0; } .rz.e { right: 0; } .rz.w { left: 0; }
  .rz.ne, .rz.nw, .rz.se, .rz.sw { width: 12px; height: 12px; }
  .rz.ne { top: 0; right: 0; cursor: nesw-resize; } .rz.sw { bottom: 0; left: 0; cursor: nesw-resize; }
  .rz.nw { top: 0; left: 0; cursor: nwse-resize; } .rz.se { bottom: 0; right: 0; cursor: nwse-resize; }
  .panel.min { height: auto !important; }
  .panel.min .rz:not(.e):not(.w) { display: none; }
  .panel.sizing { user-select: none; }
  /* Narrower than the normal 392px: everything inside scales down to fit instead of being cut off. */
  .panel > :not(.rz) { zoom: var(--fit, 1); }
  .body::-webkit-scrollbar { width: 6px; } .body::-webkit-scrollbar-thumb { background: var(--line-2); border-radius: 3px; }
  .sec { padding: 10px 12px; border-bottom: 1px solid var(--line); }
  .sec:last-child { border-bottom: 0; }
  .label { font-size: 11px; color: var(--muted); font-weight: 600; margin-bottom: 8px; display: flex; justify-content: space-between; }

  /* verdict */
  .verdict { display: flex; align-items: center; gap: 12px; }
  .vbadge { font-weight: 800; font-size: 15px; padding: 7px 14px; border-radius: 8px; letter-spacing: .2px; }
  .Good { background: rgba(42,214,135,.14); color: var(--green); }
  .Fair { background: rgba(240,185,11,.14); color: var(--yellow); }
  .Weak { background: rgba(255,140,60,.15); color: #ff9a4d; }
  .Avoid { background: rgba(246,70,93,.15); color: var(--red); }
  .vmain { flex: 1; min-width: 0; }
  .vline { font-size: 11px; color: var(--muted); }
  .vbig { font-size: 15px; font-weight: 700; margin-top: 2px; }
  .vbig .arrow { color: var(--dim); margin: 0 4px; font-weight: 500; }
  .gold { color: var(--gold); }
  .pos { color: var(--green); } .neg { color: var(--red); } .flat { color: var(--muted); }

  /* compare table */
  .cmp { display: grid; grid-template-columns: 1fr 64px 64px 58px; gap: 0 8px; align-items: center; }
  .cmp .h { font-size: 10.5px; color: var(--dim); font-weight: 600; padding-bottom: 4px; text-align: right; }
  .cmp .h:first-child { text-align: left; }
  .cmp .m { color: var(--text); font-weight: 600; padding-top: 6px; }
  .cmp .m small { color: var(--dim); font-weight: 500; margin-left: 4px; }
  .cmp .v { text-align: right; padding-top: 6px; }
  .cmp .d { text-align: right; padding-top: 6px; font-weight: 700; }
  .split { grid-column: 1 / -1; height: 3px; border-radius: 2px; background: var(--line); display: flex; overflow: hidden; margin-top: 5px; }
  .split i { display: block; height: 100%; }
  .split .g { background: #5a6070; } .split .r { background: var(--blue); }

  /* signals */
  .sig { display: flex; gap: 8px; align-items: flex-start; padding: 4px 0; color: #d3d6de; }
  .sig .ic { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; font-size: 10px; font-weight: 800; margin-top: 1px; }
  .sig.good .ic { background: rgba(42,214,135,.14); color: var(--green); }
  .sig.warn .ic { background: rgba(240,185,11,.14); color: var(--yellow); }
  .sig.bad .ic { background: rgba(246,70,93,.15); color: var(--red); }

  /* mini lists on overview */
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .mini { min-width: 0; background: var(--row); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; }
  .mini .mh { font-size: 10.5px; color: var(--muted); font-weight: 600; display: flex; justify-content: space-between; margin-bottom: 4px; }
  .mrow { display: flex; align-items: center; gap: 6px; padding: 3px 0; }
  .mrow .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #d3d6de; }
  .dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--dim); }
  .dot.bad { background: var(--red); } .dot.warn { background: var(--yellow); } .dot.good { background: var(--green); }

  /* item rows */
  .row { display: flex; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--line); background: var(--bg); }
  .row:hover { background: var(--row); }
  .thumb { flex: none; width: 46px; height: 46px; border-radius: 7px; border: 1px solid var(--line-2); background: #1a1c23;
    display: grid; place-items: center; overflow: hidden; color: var(--muted); font-weight: 800; font-size: 13px; }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }
  .rmain { flex: 1; min-width: 0; }
  .rtop { display: flex; align-items: baseline; gap: 8px; }
  .rname { flex: 1; min-width: 0; color: var(--text); font-weight: 700; font-size: 13px; text-decoration: none;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rname:hover { color: #9fb2ff; }
  .rval { font-size: 13px; font-weight: 700; color: var(--gold); white-space: nowrap; }
  .rval small { color: var(--dim); font-weight: 600; font-size: 10.5px; margin-right: 3px; }
  .stats { display: flex; gap: 10px; margin-top: 5px; flex-wrap: wrap; }
  .st { display: inline-flex; align-items: center; gap: 3px; color: var(--muted); font-size: 11px; font-weight: 600; }
  .st b { font-weight: 700; }
  .st svg { width: 11px; height: 11px; }
  .flags { display: flex; gap: 4px; margin-top: 5px; flex-wrap: wrap; }
  .flag { font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
  .flag.bad { background: rgba(246,70,93,.15); color: #ff7385; }
  .flag.warn { background: rgba(240,185,11,.13); color: #f5cd4a; }
  .sub { font-size: 10.5px; color: var(--dim); margin-top: 4px; }
  .empty { padding: 18px 12px; color: var(--muted); }
  .support { flex: none; display: block; padding: 7px 12px; text-align: center; font-weight: 700; font-size: 11.5px; color: #9fc8ff;
    text-decoration: none; background: var(--surface); border-top: 1px solid var(--line); }
  .support:hover { color: #fff; background: rgba(61,155,255,.14); }
  .foot { padding: 8px 12px; font-size: 10.5px; color: var(--dim); border-top: 1px solid var(--line); background: var(--surface); }
  .spin { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--line-2); border-top-color: var(--blue);
    border-radius: 50%; animation: s .8s linear infinite; vertical-align: -2px; margin-right: 6px; }
  @keyframes s { to { transform: rotate(360deg); } }
  `;

  const ICON = {
    trades: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 5h9l-2.5-2.5M13 11H4l2.5 2.5"/></svg>',
    demand: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5l1.9 4.2 4.6.4-3.5 3 1.1 4.5L8 11.3 3.9 13.6 5 9.1 1.5 6.1l4.6-.4z"/></svg>',
    trend: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12l4-4 3 3 5-6"/></svg>',
    week: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 7h11M5.5 2v3M10.5 2v3"/></svg>',
    copies: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.8C3 3.3 3.3 3 3.8 3h6.7"/></svg>'
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sign = (x) => (x == null ? 'flat' : x > 0.005 ? 'pos' : x < -0.005 ? 'neg' : 'flat');
  const short = (n) => (n == null ? '—' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : fmt(n));
  const pctNum = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%');

  const FLAG_SHORT = { projected: 'Projected', barelyTraded: 'Barely trades', slowTrader: 'Slow', terribleDemand: 'Terrible demand',
    lowDemand: 'Low demand', fallingFast: 'Falling fast', weekSpike: 'Spiked', newLimited: 'New limited',
    massGiftCard: 'Gift card', seasonalOff: 'Off-season', seasonal: 'Seasonal' };

  function worstSev(r) {
    if (r.flags.some((f) => f.sev === 'bad')) return 'bad';
    if (r.flags.length) return 'warn';
    return 'good';
  }

  function cmpRow(label, hint, give, get, diff) {
    const total = (give || 0) + (get || 0) || 1;
    return `<div class="m">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</div>
      <div class="v">${short(give)}</div><div class="v">${short(get)}</div>
      <div class="d ${sign(diff)}">${pct(diff)}</div>
      <div class="split"><i class="g" style="width:${((give || 0) / total) * 100}%"></i><i class="r" style="width:${((get || 0) / total) * 100}%"></i></div>`;
  }

  function miniList(title, rows, robux, robuxValue) {
    const items = rows.map((r) => `<div class="mrow"><span class="dot ${worstSev(r)}"></span><span class="nm" title="${esc(r.name)}">${esc(r.name)}</span><span class="gold">${short(r.tv)}</span></div>`).join('');
    const rb = robux ? `<div class="mrow"><span class="dot"></span><span class="nm">Robux</span><span class="gold">${short(robuxValue)}</span></div>` : '';
    return `<div class="mini"><div class="mh"><span>${esc(title)}</span><span>${rows.length + (robux ? 1 : 0)}</span></div>${items}${rb}</div>`;
  }

  function itemRow(r) {
    const initials = esc((r.name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());
    const demandCls = r.demand === 'amazing' || r.demand === 'high' ? 'pos' : r.demand === 'normal' ? 'flat' : r.demand ? 'neg' : 'flat';
    const stats = [
      r.trades30 != null ? `<span class="st" title="Tracked trades, last 30 days">${ICON.trades}<b>${short(r.trades30)}</b></span>` : '',
      r.demand ? `<span class="st ${demandCls}" title="Demand">${ICON.demand}<b>${esc(r.demand)}</b></span>` : '',
      Number.isFinite(r.trend6mo) ? `<span class="st ${sign(r.trend6mo / 100)}" title="Trade value, ${esc(r.trendLabel || 'past 6 months')}">${ICON.trend}<b>${pctNum(r.trend6mo)}</b><span style="color:var(--dim)">6M</span></span>` : '',
      Number.isFinite(r.weekPct) ? `<span class="st ${sign(r.weekPct / 100)}" title="Past week">${ICON.week}<b>${pctNum(r.weekPct)}</b><span style="color:var(--dim)">7D</span></span>` : '',
      r.copies != null ? `<span class="st" title="Copies">${ICON.copies}<b>${short(r.copies)}</b></span>` : ''
    ].join('');
    const flags = r.flags.length ? `<div class="flags">${r.flags.map((f) => `<span class="flag ${f.sev}" title="${esc(f.text)}">${esc(FLAG_SHORT[f.key] || f.text)}</span>`).join('')}</div>` : '';
    const sub = [r.paper != null && !r.paperIsRap ? `Site ${fmt(r.paper)}` : null, r.rap != null ? `RAP ${fmt(r.rap)}` : null].filter(Boolean).join(' · ');
    return `<div class="row">
      <div class="thumb" data-thumb="${esc(r.assetId)}">${initials}</div>
      <div class="rmain">
        <div class="rtop"><a class="rname" href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.name)}">${esc(r.name)}</a>
          <span class="rval"><small>TV</small>${fmt(r.tv)}</span></div>
        <div class="stats">${stats}</div>
        ${flags}
        ${r.tvNote ? `<div class="sub">${esc(r.tvNote)}</div>` : ''}
        ${sub ? `<div class="sub">${sub}</div>` : ''}
      </div></div>`;
  }

  function robuxRow(amount, value) {
    return `<div class="row"><div class="thumb" style="color:var(--green)">R$</div><div class="rmain">
      <div class="rtop"><span class="rname">Robux</span><span class="rval"><small>TV</small>${fmt(value)}</span></div>
      <div class="sub">${fmt(amount)} Robux${value !== amount ? ' · counts as 70% after the fee' : ''}</div></div></div>`;
  }

  // Roblox item pictures. Works on roblox.com; elsewhere the initials stay.
  const thumbCache = new Map();
  async function loadThumbs(root) {
    const els = [...root.querySelectorAll('[data-thumb]')];
    const need = [...new Set(els.map((e) => e.dataset.thumb))].filter((id) => /^\d{1,20}$/.test(id) && !thumbCache.has(id)).slice(0, 100);
    if (need.length) {
      try {
        const res = await fetch(`https://thumbnails.roblox.com/v1/assets?assetIds=${need.join(',')}&returnPolicy=PlaceHolder&size=110x110&format=Png&isCircular=false`);
        const json = await res.json();
        for (const d of json.data || []) if (/^https:\/\/[\w.-]+\.rbxcdn\.com\//.test(d.imageUrl || '')) thumbCache.set(String(d.targetId), d.imageUrl);
      } catch (_) { /* keep initials */ }
    }
    for (const el of els) {
      const url = thumbCache.get(el.dataset.thumb);
      if (url && !el.querySelector('img')) el.innerHTML = `<img src="${esc(url)}" alt="">`;
    }
  }

  function create(onRefresh) {
    const host = document.createElement('div');
    host.id = 'rta-host';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="panel">
        <div class="head"><span class="logo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"> <defs> <linearGradient id="rta-sl" x1="0" x2="1"><stop offset="0" stop-color="#3d9bff" stop-opacity="0"/><stop offset=".5" stop-color="#5fb0ff"/><stop offset="1" stop-color="#3d9bff" stop-opacity="0"/></linearGradient> <linearGradient id="rta-glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d9bff" stop-opacity="0"/><stop offset="1" stop-color="#3d9bff" stop-opacity=".35"/></linearGradient> </defs> <rect x="4" y="4" width="120" height="120" rx="28" fill="#0b0c0f"/> <rect x="4.5" y="4.5" width="119" height="119" rx="27.5" fill="none" stroke="#2a2d37"/> <path d="M42 96V32h26c13 0 22 8 22 20 0 9-5 15-13 18l15 26H76L63 72h-6v24z M57 45v15h10c5 0 8-3 8-7.5S72 45 67 45z" fill="#fff"/> <rect x="22" y="44" width="84" height="22" fill="url(#rta-glow)"/> <rect x="18" y="64" width="92" height="5" rx="2.5" fill="url(#rta-sl)"/> <path d="M20 38V24a4 4 0 0 1 4-4h14M90 20h14a4 4 0 0 1 4 4v14M108 90v14a4 4 0 0 1-4 4H90M38 108H24a4 4 0 0 1-4-4V90" fill="none" stroke="#3d9bff" stroke-width="7" stroke-linecap="round"/> </svg></span><span class="title">RoAnalyzer</span><span class="pnl" id="pnl" hidden></span><span class="grow"></span><span class="pill" id="type" hidden></span>
          <button class="icon" id="refresh" title="Refresh values">⟳</button><button class="icon" id="min" title="Minimize">–</button></div>
        <div class="tabs" id="tabs" hidden>
          <button class="tab on tt" data-tab="overview">Overview</button>
          <button class="tab tt" data-tab="give">Give<span class="n" id="ng"></span></button>
          <button class="tab tt" data-tab="get">Get<span class="n" id="nr"></span></button>
          <button class="tab" data-tab="history" id="htab" hidden>History<span class="n" id="nh"></span></button>
          <button class="tab" data-tab="drops">Drops</button>
          <button class="tab" data-tab="events">Events</button>
        </div>
        <div class="body" id="body"><div class="empty">Open a trade to analyze it.</div></div>
        <a class="support" href="https://ko-fi.com/zen404" target="_blank" rel="noopener noreferrer">☕ Support RoAnalyzer</a>
        ${['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => `<div class="rz ${d}" data-d="${d}"></div>`).join('')}
      </div>`;
    document.documentElement.appendChild(host);

    const $ = (id) => root.getElementById(id);
    const panel = root.querySelector('.panel');
    const body = $('body');
    let current = null, pnl = null, msgHtml = '';
    let tab = 'overview';

    $('min').onclick = () => panel.classList.toggle('min');
    $('refresh').onclick = () => onRefresh && onRefresh();
    function select(name) {
      tab = name;
      for (const t of root.querySelectorAll('.tab')) t.classList.toggle('on', t.dataset.tab === name);
      syncTabs();
      draw();
    }
    // Trade tabs only exist with a trade open; History only once win/loss loaded.
    function syncTabs() {
      for (const t of root.querySelectorAll('.tt')) t.hidden = !current;
      $('htab').hidden = !pnl;
      $('tabs').hidden = false;
    }
    $('tabs').addEventListener('click', (e) => {
      const b = e.target.closest('.tab');
      if (b) select(b.dataset.tab);
    });
    $('pnl').addEventListener('click', () => { if (pnl) select(tab === 'history' && current ? 'overview' : 'history'); });

    // Drag by the header.
    root.querySelector('.head').addEventListener('mousedown', (e) => {
      if (e.target.closest('.icon')) return;
      const rect = panel.getBoundingClientRect();
      const dx = e.clientX - rect.left, dy = e.clientY - rect.top;
      const move = (ev) => {
        panel.style.left = Math.round(Math.max(0, ev.clientX - dx)) + 'px';
        panel.style.top = Math.round(Math.max(0, ev.clientY - dy)) + 'px';
        panel.style.right = 'auto';
      };
      const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });

    // Resize by dragging any side or corner. The size is remembered (on this computer only).
    const BASE_W = 392, MIN_W = 220, MIN_H = 120;
    // Scale the contents with the panel's width (never above normal size).
    const fit = () => {
      const z = Math.min(1, panel.offsetWidth / BASE_W);
      panel.style.setProperty('--fit', z.toFixed(3));
    };
    if (globalThis.ResizeObserver) new ResizeObserver(fit).observe(panel);
    fit();
    const store = globalThis.chrome && chrome.storage && chrome.storage.local;
    function applySize(w, h) {
      const maxW = window.innerWidth - 8, maxH = window.innerHeight - 8;
      if (w) panel.style.width = Math.round(Math.min(Math.max(w, MIN_W), maxW)) + 'px';
      if (h) { panel.style.height = Math.round(Math.min(Math.max(h, MIN_H), maxH)) + 'px'; panel.style.maxHeight = 'none'; }
    }
    if (store) {
      try {
        store.get('panelSize', (v) => {
          const s = v && v.panelSize;
          if (s && Number.isFinite(s.w) && Number.isFinite(s.h)) applySize(s.w, s.h);
        });
      } catch (_) { /* extension reloaded: keep the default size */ }
    }
    panel.addEventListener('mousedown', (e) => {
      const h = e.target.closest('.rz');
      if (!h) return;
      e.preventDefault(); e.stopPropagation();
      const d = h.dataset.d;
      const r = panel.getBoundingClientRect();
      // Pin by left/top so dragging the left or top edge works.
      panel.style.left = Math.round(r.left) + 'px'; panel.style.top = Math.round(r.top) + 'px'; panel.style.right = 'auto';
      const sx = e.clientX, sy = e.clientY;
      panel.classList.add('sizing');
      let raf = 0, last = null;
      const step = () => {
        raf = 0;
        const dx = last.clientX - sx, dy = last.clientY - sy;
        let w = r.width, ht = r.height, left = r.left, top = r.top;
        if (d.includes('e')) w = r.width + dx;
        if (d.includes('w')) { w = r.width - dx; }
        if (d.includes('s')) ht = r.height + dy;
        if (d.includes('n')) { ht = r.height - dy; }
        // Keep the panel on screen: growing right/down stops at the window's edge.
        const maxW = d.includes('w') ? r.right : window.innerWidth - r.left - 4;
        const maxH = d.includes('n') ? r.bottom : window.innerHeight - r.top - 4;
        w = Math.max(Math.min(w, maxW), Math.min(MIN_W, maxW));
        ht = Math.max(Math.min(ht, maxH), Math.min(MIN_H, maxH));
        if (d.includes('w')) left = Math.max(0, r.right - w);
        if (d.includes('n')) top = Math.max(0, r.bottom - ht);
        panel.style.width = Math.round(w) + 'px';
        panel.style.left = Math.round(left) + 'px';
        if (!panel.classList.contains('min')) {
          panel.style.height = Math.round(ht) + 'px'; panel.style.maxHeight = 'none';
          panel.style.top = Math.round(top) + 'px';
        }
      };
      const move = (ev) => { last = ev; if (!raf) raf = requestAnimationFrame(step); };
      const up = () => {
        window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
        if (raf) cancelAnimationFrame(raf);
        panel.classList.remove('sizing');
        const b = panel.getBoundingClientRect();
        const size = { w: Math.round(b.width), h: Math.round(parseFloat(panel.style.height) || b.height) };
        if (store) { try { store.set({ panelSize: size }); } catch (_) {} }
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });

    function overview(a) {
      return `
        <div class="sec"><div class="verdict">
          <span class="vbadge ${a.verdict}">${a.verdict}</span>
          <div class="vmain"><div class="vline">Trade value · score ${pct(a.score)} after flags</div>
            <div class="vbig"><span>${fmt(a.give.tv)}</span><span class="arrow">→</span><span class="gold">${fmt(a.get.tv)}</span>
              <span class="${sign(a.tvDiff)}" style="font-size:13px;margin-left:6px">${pct(a.tvDiff)}</span></div></div>
        </div></div>
        <div class="sec"><div class="label"><span>Compare</span></div>
          <div class="cmp"><div class="h">Metric</div><div class="h">Give</div><div class="h">Get</div><div class="h">Δ</div>
            ${cmpRow('Trade value', 'Rotility', a.give.tv, a.get.tv, a.tvDiff)}
            ${cmpRow('Site value', 'Rolimons', a.give.paper, a.get.paper, a.paperDiff)}
            ${cmpRow('RAP', '', a.give.rap, a.get.rap, a.rapDiff)}
            ${a.give.trades || a.get.trades ? cmpRow('Trades/30d', 'weighted', a.give.trades, a.get.trades, a.give.trades ? (a.get.trades - a.give.trades) / a.give.trades : null) : ''}
          </div></div>
        <div class="sec"><div class="label"><span>Signals</span><span>${a.reasons.length}</span></div>
          ${a.reasons.map((r) => `<div class="sig ${r.sev}"><span class="ic">${r.sev === 'good' ? '✓' : r.sev === 'bad' ? '✕' : '!'}</span><span>${esc(r.text)}</span></div>`).join('')}</div>
        <div class="sec"><div class="cols">
          ${miniList('You give', a.give.rows, a.give.robux, a.give.robuxValue)}
          ${miniList('You get', a.get.rows, a.get.robux, a.get.robuxValue)}
        </div></div>`;
    }

    function chart(points, W, H) {
      const pts = [0, ...points];
      const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
      const y = (v) => H - 2 - ((v - lo) / span) * (H - 4);
      const line = pts.map((v, i) => ((i / (pts.length - 1)) * W).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
      return { line, zeroY: y(0) };
    }
    const pnlColor = (x) => (x > 0.005 ? 'var(--green)' : x < -0.005 ? 'var(--red)' : 'var(--muted)');

    function history(p) {
      const W = 360, H = 80;
      const { line, zeroY } = chart(p.points, W, H);
      const c = pnlColor(p.pct);
      const rows = p.trades.slice().reverse().map((t) => {
        const d = t.get - t.give, pc = t.give ? d / t.give : 0;
        const when = t.created ? new Date(t.created).toLocaleDateString() : '';
        return `<div class="hrow"><div class="hmain"><div class="hname">${esc(t.user || 'Trade')}</div>
            <div class="hsub">${when} · ${fmt(t.give)} → ${fmt(t.get)}</div></div>
          <div class="hd ${sign(pc)}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}<small>${pct(pc)}</small></div></div>`;
      }).join('');
      return `<div class="sec"><div class="label"><span>Win/loss · last ${p.n} completed trades</span><span style="color:${c}">${p.total >= 0 ? '+' : '−'}${fmt(Math.abs(p.total))} (${pct(p.pct)})</span></div>
          <svg class="hchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
            <line x1="0" x2="${W}" y1="${zeroY}" y2="${zeroY}" stroke="var(--line-2)" stroke-dasharray="3 3"/>
            <polygon points="0,${zeroY} ${line} ${W},${zeroY}" fill="${c}" opacity=".15"/>
            <polyline points="${line}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
          <div class="hsum"><span>Gave <b>${fmt(p.gave)}</b></span><span>Got <b>${fmt(p.got)}</b></span></div></div>
        ${rows}`;
    }

    // ---- Drops / Events (public Roblox lists, see feeds.js) ----
    const ago = (iso) => {
      const d = (Date.now() - Date.parse(iso)) / 864e5;
      return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 60 ? Math.floor(d) + 'd ago' : new Date(iso).toLocaleDateString();
    };
    const rbx = (n) => (n == null ? '—' : n === 0 ? 'Free' : 'R$ ' + short(n));
    function dropRow(i) {
      const stock = i.total ? (i.left > 0 ? `<span class="st pos"><b>${fmt(i.left)}</b>/${fmt(i.total)} left</span>` : `<span class="st neg"><b>Sold out</b>/${fmt(i.total)}</span>`) : '';
      const resale = i.resale && !(i.left > 0) ? `<span class="st">Resale <b>${rbx(i.resale)}</b></span>` : '';
      return `<div class="row"><div class="thumb" data-thumb="${esc(i.id)}">${esc(i.name.slice(0, 2).toUpperCase())}</div><div class="rmain">
        <div class="rtop"><a class="rname" href="https://www.roblox.com/catalog/${esc(i.id)}" target="_blank" rel="noopener" title="${esc(i.name)}">${esc(i.name)}</a>
          <span class="rval">${rbx(i.price)}</span></div>
        <div class="stats"><span class="flag ${i.unique ? 'warn' : 'bad'}" style="background:var(--blue-bg);color:#9fb2ff">${i.unique ? 'Limited U' : 'Limited'}</span>${stock}${resale}<span class="st">${ago(i.created)}</span></div>
      </div></div>`;
    }
    function freeRow(i) {
      const where = i.where === 'ExperiencesDevApiOnly' ? 'In a game only' : i.where === 'ShopOnly' ? 'Marketplace' : 'Marketplace + games';
      return `<div class="row"><div class="thumb" data-thumb="${esc(i.id)}">${esc(i.name.slice(0, 2).toUpperCase())}</div><div class="rmain">
        <div class="rtop"><a class="rname" href="https://www.roblox.com/catalog/${esc(i.id)}" target="_blank" rel="noopener">${esc(i.name)}</a><span class="rval" style="color:var(--green)">Free</span></div>
        <div class="stats"><span class="st">${where}</span>${i.limited ? '<span class="st warn">Limited</span>' : ''}<span class="st">${ago(i.created)}</span></div></div></div>`;
    }
    function gameRow(g) {
      return `<div class="row"><div class="thumb" style="color:var(--blue)">▶</div><div class="rmain">
        <div class="rtop"><a class="rname" href="https://www.roblox.com/games/${esc(g.placeId)}" target="_blank" rel="noopener" title="${esc(g.name)}">${esc(g.name)}</a></div>
        <div class="stats">${g.playing ? `<span class="st"><b>${short(g.playing)}</b> playing</span>` : ''}<span class="st">${esc(g.sort || '')}</span></div></div></div>`;
    }
    const feeds = {};
    function feed(kind) {
      if (feeds[kind]) return feeds[kind];
      if (!globalThis.RTA_Feeds) return { error: 'not available here' };
      feeds[kind] = { loading: true };
      RTA_Feeds[kind]().then((v) => { feeds[kind] = { v }; }, (e) => { feeds[kind] = { error: e.message }; })
        .then(() => { if (tab === kind) draw(); });
      return feeds[kind];
    }
    function feedView(kind) {
      const f = feed(kind);
      if (f.loading) return '<div class="empty"><span class="spin"></span>Loading…</div>';
      if (f.error) return `<div class="empty">Couldn't load: ${esc(f.error)}</div>`;
      if (kind === 'drops') {
        return `<div class="sec"><div class="label" style="margin:0"><span>Newest limiteds from Roblox</span><span>${f.v.length}</span></div></div>` +
          (f.v.map(dropRow).join('') || '<div class="empty">Nothing new right now.</div>') +
          '<div class="foot">From Roblox\'s Marketplace, newest first · click a name to open it and buy</div>';
      }
      const { items, games } = f.v;
      return `<div class="sec"><div class="label" style="margin:0"><span>Free Roblox items (last 120 days)</span><span>${items.length}</span></div></div>` +
        (items.map(freeRow).join('') || '<div class="empty">No new free Roblox items.</div>') +
        `<div class="sec"><div class="label" style="margin:0"><span>Popular games advertising an event</span><span>${games.length}</span></div></div>` +
        (games.map(gameRow).join('') || '<div class="empty">No event games on the charts right now.</div>') +
        '<div class="foot">Roblox doesn\'t publish an event list: games are picked from its Top Playing / Trending charts by names like "EVENT", "🎁" or "FREE UGC". Check the game page before playing.</div>';
    }

    function draw() {
      if (tab === 'drops' || tab === 'events') { body.innerHTML = feedView(tab); loadThumbs(body); return; }
      if (tab === 'history' && pnl) {
        body.innerHTML = history(pnl) + '<div class="foot">Rolimons values as of today, not at trade time · Robux counted per your post-tax setting</div>';
        return;
      }
      if (tab === 'history') tab = 'overview';
      if (!current) { body.innerHTML = `<div class="empty">${msgHtml || 'Open a trade to analyze it.'}</div>`; return; }
      const a = current;
      if (tab === 'overview') body.innerHTML = overview(a);
      else {
        const s = tab === 'give' ? a.give : a.get;
        body.innerHTML = s.rows.map(itemRow).join('') + (s.robux ? robuxRow(s.robux, s.robuxValue) : '') || '<div class="empty">No items.</div>';
      }
      body.insertAdjacentHTML('beforeend', '<div class="foot">Rotility + Rolimons · cached ~10 min · click a name for its Rotility page · a guide, not a guarantee</div>');
      loadThumbs(body);
    }

    function message(html) {
      current = null;
      msgHtml = html;
      $('type').hidden = true;
      if (!['history', 'drops', 'events'].includes(tab)) tab = 'overview';
      for (const t of root.querySelectorAll('.tab')) t.classList.toggle('on', t.dataset.tab === tab);
      syncTabs();
      draw();
    }

    // Win/loss across your recent completed trades: running value gained, oldest -> newest.
    function setPnl(p) {
      const el = $('pnl');
      pnl = p && p.points.length ? p : null;
      if (!pnl) { el.hidden = true; syncTabs(); if (tab === 'history') select('overview'); return; }
      const W = 54, H = 18;
      const { line, zeroY } = chart(p.points, W, H);
      const color = pnlColor(p.pct);
      $('nh').textContent = p.n;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
          <line x1="0" x2="${W}" y1="${zeroY}" y2="${zeroY}" stroke="var(--line-2)" stroke-width="1" stroke-dasharray="2 2"/>
          <polygon points="0,${zeroY} ${line} ${W},${zeroY}" fill="${color}" opacity=".18"/>
          <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <span style="color:${color}">${p.pct > 0 ? '+' : ''}${(p.pct * 100).toFixed(1)}%</span>`;
      el.title = `Win/loss, last ${p.n} completed trades: ${p.total >= 0 ? '+' : '−'}${fmt(Math.abs(p.total))} value. Click for the list.`;
      el.hidden = false;
      syncTabs();
      if (tab === 'history') draw();
    }

    return {
      host,
      setPnl,
      select,
      minimize(on) { panel.classList.toggle('min', on); },
      showEmpty(msg) { message(esc(msg)); },
      showLoading(n) { message(`<span class="spin"></span>Loading values for ${n} item${n === 1 ? '' : 's'}…`); },
      showError(msg) { message(`Couldn't load values: ${esc(msg)}`); },
      render(a) {
        current = a;
        $('type').hidden = false;
        $('type').textContent = a.type === 'upgrade' ? 'Upgrade' : a.type === 'downgrade' ? 'Downgrade' : 'Even swap';
        $('ng').textContent = a.give.rows.length + (a.give.robux ? 1 : 0);
        $('nr').textContent = a.get.rows.length + (a.get.robux ? 1 : 0);
        syncTabs();
        draw();
      }
    };
  }

  return { create };
})();
