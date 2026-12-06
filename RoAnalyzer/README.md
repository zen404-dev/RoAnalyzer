# RoAnalyzer

A Chrome extension that shows a scoring panel when you open a trade on roblox.com.

## Install (Chrome)

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `RoAnalyzer` folder.
4. Open https://www.roblox.com/trades and click a trade. The panel appears at the top right.
   You can drag it by its header, minimize it with `–`, and reload values with `⟳`.

After editing any file, click the reload icon on the extension's card in `chrome://extensions`, then refresh the Roblox tab.

## What it shows

- **Verdict**: Good / Fair / Weak / Avoid, from trade value adjusted for the trade type and red flags.
- **Compare bars**: trade value (Rotility), trade-site value (Rolimons value, or RAP when there is none), RAP, and how often the items trade.
- **Why**: the reasons behind the verdict.
- **Each item**: trade value, demand, trades per 30 days, 6-month trend bar, and flags.

## How it scores

- Trade value is Rotility's RTV. When Rotility says the RTV is matched to dollar prices, it uses the Robux sales figure instead.
- Downgrades are expected to give you about +5% extra; upgrades are allowed about −5%.
- Received items lose points for: projected RAP, barely trading (<30 trades/30d) or slow (<120),
  low or terrible demand, falling 50%+, jumping 15%+ in a week, being a limited for under 30 days,
  being a mass-copy gift card item, or being a seasonal item.
- Giving away flagged items earns back a little.
- Robux you receive counts at 70% (the 30% fee).

## Where the data comes from

- Roblox: the extension listens to the trade details Roblox's own page already loads. It never sends trades or other requests to Roblox.
- Rotility: the public item page for each item in the trade, cached ~10 minutes.
- Rolimons: the public item list, cached ~5 minutes.

## Limits

- The trade builder (Your Offer / Your Request) is read from the screen by item name, so it needs to have seen those
  items in an inventory or trade first. Robux typed into the builder isn't counted yet.
- If Rotility changes its page layout, some numbers may show as "—" until the parser is updated.

## Test without Roblox

`node test/serve.js`, then open http://localhost:5179/test/index.html. It replays one saved trade.
