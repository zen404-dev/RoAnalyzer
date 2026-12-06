// Reads the numbers off a public Rotility item page.
// Rotility has a JSON API, but it is invite-only and doesn't include trade
// counts, so we read the same page a person would see.
var RTA_Parser = (() => {
  const NUM = '(\\d{1,3}(?:,\\d{3})*)'; // stops at the right digit even when text runs together
  const toNum = (s) => (s == null ? null : Number(String(s).replace(/[^\d]/g, '')));

  function parseRotility(html, assetId) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const t = doc.body ? doc.body.textContent || '' : '';
    const m = (re) => t.match(re);

    const title = (doc.querySelector('title') && doc.querySelector('title').textContent) || '';
    const name = title.split(' value, RAP')[0].trim() || null;

    const rtv = m(new RegExp('RTVR\\$' + NUM));
    const rap = m(new RegExp('RAPR\\$' + NUM));
    const best = m(new RegExp('Best price.{0,40}?R\\$' + NUM));
    const avg7 = m(new RegExp('Average sale, 7 days\\s*' + NUM + '\\s*sales?R\\$' + NUM));
    const demand = m(/Demand is (\w+): ([\d,]+) sales? and ([\d,]+) tracked trades? in the last 30 days/);
    const demandWord = demand ? demand[1] : (m(/(Terrible|Low|Normal|High|Amazing) demand/) || [])[1];
    const six = m(/RTV ([▲▼])([\d.]+)% (past 6 months|since [A-Z][a-z]{2} \d{1,2}, \d{4})/);
    const week = m(/([+−-])R\$ ?[\d,]+ \(([+−-]?[\d.]+)%\) past week/);
    const projPct = m(/RAP sits[^\d]{0,12}(\d+)%/);
    const salesAlone = m(new RegExp('Sales alone put it at R\\$[^\\d]{0,12}' + NUM));
    const copies = m(new RegExp('Copies' + NUM));
    const gift = m(/This item was available when you redeemed[^.]*\./);
    const wentLimited = m(/went limited (?:on )?([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})/);
    const fairMedian = m(/fair[‑-]?trades? median[^\d]{0,4}([\d.,]+)\s?(K)?/i);

    let limitedSince = null;
    if (wentLimited) {
      const d = new Date(`${wentLimited[1]} ${wentLimited[2]}, ${wentLimited[3]}`);
      if (!isNaN(d)) limitedSince = d.toISOString();
    }

    let fairTrade = null;
    if (fairMedian) {
      const v = parseFloat(fairMedian[1].replace(/,/g, ''));
      fairTrade = fairMedian[2] || v < 100 ? Math.round(v * 1000) : Math.round(v);
    }

    const weekPct = week ? (week[1] === '+' ? 1 : -1) * Math.abs(parseFloat(week[2])) : /Unchanged past week/.test(t) ? 0 : null;

    return {
      assetId: String(assetId),
      name,
      url: 'https://rotility.com/item/' + assetId,
      rtv: rtv ? toNum(rtv[1]) : null,
      rap: rap ? toNum(rap[1]) : null,
      bestPrice: best ? toNum(best[1]) : null,
      avgSale7: avg7 ? toNum(avg7[2]) : null,
      demand: demandWord ? demandWord.toLowerCase() : null,
      sales30: demand ? toNum(demand[2]) : null,
      trades30: demand ? toNum(demand[3]) : null,
      trend6mo: six ? (six[1] === '▲' ? 1 : -1) * parseFloat(six[2]) : null,
      trendLabel: six ? six[3] : null,
      weekPct,
      projected: /Projected\. RAP sits/.test(t),
      projectedPct: projPct ? Number(projPct[1]) : null,
      usdBased: /Matched to its US dollar value/.test(t),
      salesAlone: salesAlone ? toNum(salesAlone[1]) : null,
      fairTrade,
      copies: copies ? toNum(copies[1]) : null,
      giftCard: gift ? gift[0] : null,
      limitedSince
    };
  }

  return { parseRotility };
})();
