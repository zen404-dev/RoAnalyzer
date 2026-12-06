// Toolbar popup: one switch per setting, saved to chrome.storage.sync.
(async () => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (globalThis.chrome && chrome.runtime && chrome.runtime.getManifest) document.getElementById('ver').textContent = 'v' + chrome.runtime.getManifest().version;
  await RTA_Settings.ready;
  const root = document.getElementById('opts');
  for (const group of Object.values(RTA_Settings.LABELS)) {
    const rows = Object.entries(group.keys).map(([key, [label, hint]]) => `
      <label class="opt"><div class="txt"><b>${esc(label)}</b><span>${esc(hint)}</span></div>
        <span class="sw"><input type="checkbox" data-key="${key}" ${RTA_Settings.get(key) ? 'checked' : ''}><i></i></span></label>`).join('');
    root.insertAdjacentHTML('beforeend', `<div class="sec"><h2>${esc(group.title)}</h2>${rows}</div>`);
  }
  root.addEventListener('change', (e) => {
    const k = e.target.dataset.key;
    if (k) RTA_Settings.set(k, e.target.checked);
  });

  // ---- privacy notice: shown after install/update until closed, or from the footer link ----
  const local = globalThis.chrome && chrome.storage && chrome.storage.local;
  const $ = (id) => document.getElementById(id);
  let policyLoaded = false;
  async function loadPolicy() {
    if (policyLoaded) return;
    // Our own packaged page (trusted): take its <main> content.
    const html = await (await fetch('privacy.html')).text();
    const main = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
    $('policy').replaceChildren(...[...main.childNodes].map((n) => document.importNode(n, true)));
    policyLoaded = true;
  }
  function openNotice(pending) {
    const v = pending && pending.version;
    $('ntitle').textContent = pending ? (pending.reason === 'update' ? `RoAnalyzer updated to v${v}` : `RoAnalyzer v${v} installed`) : 'Privacy policy';
    $('nsub').textContent = pending ? 'Please read the privacy policy, then close this.' : '';
    $('main').hidden = true;
    $('notice').hidden = false;
    loadPolicy().catch(() => { $('policy').textContent = "Couldn't load the policy. Use “Open in a full page”."; });
    $('nok').focus();
  }
  function closeNotice() {
    $('notice').hidden = true;
    $('main').hidden = false;
    // Closing dismisses the install/update notice for good.
    if (local) local.remove('privacyNotice');
    if (globalThis.chrome && chrome.action) chrome.action.setBadgeText({ text: '' });
  }
  $('nx').addEventListener('click', closeNotice);
  $('nok').addEventListener('click', closeNotice);
  $('showPolicy').addEventListener('click', () => openNotice(null));

  // Test hook: popup.html?notice=update shows the notice without the extension.
  const forced = new URLSearchParams(location.search).get('notice');
  if (forced) openNotice({ reason: forced, version: '0.0.0' });
  else if (local) local.get('privacyNotice', (v) => { if (v && v.privacyNotice) openNotice(v.privacyNotice); });
})();
