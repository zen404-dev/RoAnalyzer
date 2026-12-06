// Data for the panel's Drops and Events tabs. Read-only public Roblox lists,
// cached for 10 minutes so switching tabs doesn't re-ask.
var RTA_Feeds = (() => {
  const CATALOG = 'https://catalog.roblox.com/v2/search/items/details';
  const cache = {};
  async function cached(key, load) {
    const hit = cache[key];
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.value;
    const value = await load();
    cache[key] = { at: Date.now(), value };
    return value;
  }
  async function getJson(url) {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error('Roblox ' + res.status);
    return res.json();
  }
  const item = (d) => ({
    id: String(d.id), name: d.name, price: d.price, created: d.itemCreatedUtc,
    unique: (d.itemRestrictions || []).includes('LimitedUnique'),
    limited: (d.itemRestrictions || []).some((r) => /Limited|Collectible/.test(r)),
    left: d.unitsAvailableForConsumption, total: d.totalQuantity, resale: d.lowestResalePrice,
    where: d.saleLocationType, offsale: d.offSaleDeadline
  });

  // Ids end up in links: keep only well-formed ones.
  const okItem = (i) => /^\d{1,20}$/.test(i.id) && typeof i.name === 'string';

  // Newest limiteds / limited U items made by Roblox.
  function drops() {
    return cached('drops', async () => {
      const j = await getJson(`${CATALOG}?Category=1&CreatorName=Roblox&SalesTypeFilter=2&SortType=3&Limit=30`);
      return (j.data || []).map(item).filter(okItem);
    });
  }

  // Free Roblox items from the last 120 days, plus popular games advertising an event.
  const EVENT_RE = /\bevent\b|🎁|\bfree\b|\bugc\b|\blimited\b|\bday \d+\b|\bhunt\b/i;
  function events() {
    return cached('events', async () => {
      const [free, sorts] = await Promise.all([
        getJson(`${CATALOG}?Category=1&CreatorName=Roblox&MaxPrice=0&SortType=3&Limit=30`).catch(() => ({ data: [] })),
        getJson(`https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=${crypto.randomUUID()}&device=computer&country=all`).catch(() => ({ sorts: [] }))
      ]);
      const since = Date.now() - 120 * 864e5;
      const items = (free.data || []).map(item).filter((i) => okItem(i) && i.price === 0 && Date.parse(i.created) > since);
      const seen = new Set();
      const games = [];
      for (const s of sorts.sorts || []) {
        for (const g of s.games || []) {
          if (typeof g.name !== 'string' || !EVENT_RE.test(g.name) || !/^\d{1,20}$/.test(String(g.rootPlaceId)) || seen.has(g.rootPlaceId)) continue;
          seen.add(g.rootPlaceId);
          games.push({ name: g.name, placeId: g.rootPlaceId, universeId: g.universeId, playing: g.playerCount, sort: s.sortDisplayName });
        }
      }
      return { items, games: games.slice(0, 20) };
    });
  }

  return { drops, events };
})();
