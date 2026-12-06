// Runs in the page itself (MAIN world). Roblox's own trade page asks its API
// for the trade you click on; this listens to those responses (read-only) and
// hands a copy to the extension, so we know the exact items without scraping.
// It never sends any request of its own.
(() => {
  if (window.__rtaInjected) return;
  window.__rtaInjected = true;

  const WATCH = [
    /trades\.roblox\.com\/v\d+\/trades\/\d+(?:[?#]|$)/,              // one trade's details
    /inventory\.roblox\.com\/v\d+\/users\/\d+\/assets\/collectibles/, // inventories (names -> ids)
    /trades\.roblox\.com\/v\d+\/users\/\d+\/tradableItems/,           // newer inventory endpoint
    /trades\.roblox\.com\/v\d+\/trades\/(inbound|outbound|completed|inactive)/i // trade lists
  ];
  const watched = (url) => typeof url === 'string' && WATCH.some((re) => re.test(url));
  const post = (url, data) => window.postMessage({ __rta: true, url, data }, location.origin);

  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await origFetch.apply(this, args);
    try {
      const req = args[0];
      const url = typeof req === 'string' ? req : req && req.url;
      if (watched(url)) res.clone().json().then((d) => post(url, d)).catch(() => {});
    } catch (_) { /* never break the page */ }
    return res;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__rtaUrl = String(url);
    return origOpen.call(this, method, url, ...rest);
  };
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    if (watched(this.__rtaUrl)) {
      this.addEventListener('load', () => {
        try {
          const data = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
          post(this.__rtaUrl, data);
        } catch (_) { /* ignore */ }
      });
    }
    return origSend.apply(this, args);
  };
})();
