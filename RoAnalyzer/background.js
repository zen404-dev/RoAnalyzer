// Fetches item data for the content script. Lives in the extension's service
// worker so it can read rotility.com and rolimons.com without CORS limits.
// Everything is cached briefly so one trade costs a handful of requests.

const cache = new Map();

async function cached(key, ttlMs, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function rolimonsItems() {
  return cached('rolimons', 5 * 60 * 1000, async () => {
    const res = await fetch('https://www.rolimons.com/itemapi/itemdetails');
    if (!res.ok) throw new Error('Rolimons ' + res.status);
    const json = await res.json();
    return json.items || {};
  });
}

async function rotilityPage(assetId) {
  return cached('rotility:' + assetId, 10 * 60 * 1000, async () => {
    const res = await fetch('https://rotility.com/item/' + encodeURIComponent(assetId));
    if (!res.ok) throw new Error('Rotility ' + res.status);
    return res.text();
  });
}

const isId = (x) => /^\d{1,20}$/.test(String(x));

async function handle(msg) {
  if (!msg || typeof msg !== 'object') throw new Error('Bad request');
  if (msg.type === 'rolimons') {
    // Return only the requested ids: the full list is large.
    const all = await rolimonsItems();
    const out = {};
    const ids = (Array.isArray(msg.ids) ? msg.ids : []).filter(isId).slice(0, 500);
    for (const id of ids) {
      const row = all[String(id)];
      if (row) {
        out[id] = { name: row[0], rap: row[2], value: row[3], demand: row[5], trend: row[6], projected: row[7] === 1 };
      }
    }
    return out;
  }
  if (msg.type === 'rotility') {
    if (!isId(msg.id)) throw new Error('Bad item id');
    return rotilityPage(String(msg.id));
  }
  throw new Error('Unknown request ' + msg.type);
}

// On first install and after every version update, the privacy policy waits in the
// toolbar dropdown (popup) until it's closed. A "!" badge on the icon points to it.
function showBadge() {
  chrome.action.setBadgeText({ text: '!' });
  chrome.action.setBadgeBackgroundColor({ color: '#3d9bff' });
}
chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
  const version = chrome.runtime.getManifest().version;
  if (reason === 'install' || (reason === 'update' && previousVersion !== version)) {
    chrome.storage.local.set({ privacyNotice: { reason, version } }, () => {
      showBadge();
      // Open the dropdown right away where Chrome allows it; otherwise the badge waits.
      if (chrome.action.openPopup) chrome.action.openPopup().catch(() => {});
    });
  }
});
// Chrome clears badges on restart: put it back if the notice hasn't been closed yet.
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get('privacyNotice', (v) => { if (v && v.privacyNotice) showBadge(); });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only RoAnalyzer's own scripts (no other extension or website can reach this).
  if (sender.id !== chrome.runtime.id) return false;
  handle(msg).then(
    (value) => sendResponse({ ok: true, value }),
    (err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) })
  );
  return true; // keep the channel open for the async reply
});
