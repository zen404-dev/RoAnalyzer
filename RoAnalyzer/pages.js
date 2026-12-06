// Non-trade Roblox pages: only the small RoAnalyzer bar with Drops / Events.
// It never scans or changes the page. Nothing is fetched until you expand it.
// (Trade pages get the full panel from content.js instead.)
(() => {
  if (window.__rtaPages) return;
  window.__rtaPages = true;
  const opt = RTA_Settings.get;
  const onTrades = () => /\/trades?\b/i.test(globalThis.RTA_TEST_PATH || location.pathname);
  let lite = null;

  function sync() {
    const want = opt('panelEverywhere') && !onTrades();
    if (want && !lite && !document.getElementById('rta-host')) {
      lite = RTA_Panel.create(null);
      lite.minimize(true); // just the header bar until you open it
      let opened = false;
      lite.host.addEventListener('click', () => {
        if (opened) return;
        setTimeout(() => {
          if (lite.host.shadowRoot.querySelector('.panel.min')) return;
          opened = true;
          lite.select('drops');
        }, 0);
      });
    }
    if (lite) lite.host.style.display = want ? '' : 'none';
  }

  // Roblox can switch to a trades page without reloading: a cheap address check.
  let lastPath = '';
  setInterval(() => { if (location.pathname !== lastPath) { lastPath = location.pathname; sync(); } }, 1000);
  RTA_Settings.onChange(sync);
  RTA_Settings.ready.then(sync);
})();
