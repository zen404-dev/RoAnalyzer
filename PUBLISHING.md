# Publishing RoAnalyzer

Cost: **$5, once**. That's Google's one-time Chrome Web Store developer fee. There's no yearly fee, and every
extension and update after that is free.

What's ready in this folder:

| File | What it's for |
|---|---|
| `RoAnalyzer-0.4.3.zip` | The file you upload to the Chrome Web Store |
| `RoAnalyzer/icons/icon128.png` | Store icon |
| `RoAnalyzer/icons/promo-440x280.png` | Store "small promo tile" |
| `docs/index.html` + `docs/logo.svg` | Privacy policy page for GitHub Pages |
| `STORE_LISTING.md` | Text to paste into the store form |

---

## Part 1 â€” Put the privacy policy on GitHub (free)

1. Sign in to [github.com](https://github.com) (or make a free account).
2. Click **+** (top right) â†’ **New repository**. Name it `RoAnalyzer`, set it to **Public**, and click **Create repository**.
3. On the new repo page, click **uploading an existing file**. Drag in the `docs` folder and the `RoAnalyzer`
   folder (leave out `RoAnalyzer/test` if you don't want the test pages public). Click **Commit changes**.
4. Open `docs/index.html` on GitHub, click the pencil (Edit), and replace both `YOUR-GITHUB-USERNAME` with your
   GitHub username. Commit.
5. Go to **Settings** â†’ **Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*,
   **Branch** to `main`, folder `/docs`. Click **Save**.
6. Wait about a minute and refresh. GitHub shows your page address:
   `https://YOUR-GITHUB-USERNAME.github.io/RoAnalyzer/`. Open it to check. **This is your privacy policy URL.**

## Part 2 â€” Pay the $5 and set up the developer account

1. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
2. Sign in with the Google account you want the extension listed under. Its email will be shown publicly as the
   contact unless you set a different one, so consider a separate account.
3. Accept the developer agreement and pay the **$5 one-time registration fee** with your card.
4. In **Account**, fill in a publisher name (e.g. your trader name) and verify your contact email. Google won't
   let you publish until the email is verified.

## Part 3 â€” Upload and fill in the listing

1. In the dashboard click **New item** (or **Add new item**) and upload `RoAnalyzer-0.4.3.zip`.
2. **Store listing** tab:
   - Description, category and language: copy from `STORE_LISTING.md`.
   - Icon: `RoAnalyzer/icons/icon128.png`.
   - Screenshots: at least 1, sized **1280Ã—800** (or 640Ã—400). Take them on roblox.com with RoAnalyzer showing:
     a trade with the panel open, the trade list with bars, and the History tab. Win + Shift + S takes a screenshot
     on Windows; crop or resize to 1280Ã—800 in Paint (Resize â†’ Pixels, untick "Maintain aspect ratio" only if it's close).
     Blur or crop out other players' names if you want.
   - Small promo tile: `RoAnalyzer/icons/promo-440x280.png`.
3. **Privacy** tab:
   - Single purpose, and a justification for each permission: copy from `STORE_LISTING.md`.
   - Remote code: **No, I am not using remote code**.
   - Data usage: tick **Website content** only (it reads trades on roblox.com). Then tick all three
     certifications (no selling, no unrelated use, no creditworthiness use).
   - Privacy policy URL: your GitHub Pages address from Part 1.
4. **Distribution** tab:
   - **Unlisted** = only people with the link can install it (good for friends / a trading server).
   - **Public** = anyone can find it by searching.
   - Regions: all.
5. Click **Submit for review**. Reviews usually take a few days; extensions that read a site's pages can take a
   week or two. You'll get an email when it's approved or if Google wants changes.

## Updating later

1. Change the code, then raise `"version"` in `RoAnalyzer/manifest.json` (e.g. `0.4.0` â†’ `0.4.1`). The store
   rejects an upload with the same version.
2. Build a new zip (below), then in the dashboard open RoAnalyzer â†’ **Package** â†’ **Upload new package** â†’
   **Submit for review**. Installed copies update by themselves after approval.

## Privacy notice inside the extension

On first install and after every version update, RoAnalyzer puts a **!** on its toolbar icon and shows the privacy
policy at the top of its dropdown until you press **Close** (or ✕). The policy text comes from
`RoAnalyzer/privacy.html`, a copy of `docs/index.html`. **If you change the policy, change both files**, then bump the
version so everyone sees it. (Reloading the unpacked extension without changing the version doesn't show it, so
testing stays quiet.)

## Building the zip

Run this in PowerShell from the `E:\RoAnalyzer` folder. It packs everything except the test pages, with the
forward-slash paths the store expects (Windows' built-in `Compress-Archive` uses backslashes, which can be rejected):

```powershell
Add-Type -A System.IO.Compression, System.IO.Compression.FileSystem; $v = (Get-Content RoAnalyzer\manifest.json -Raw | ConvertFrom-Json).version; $out = "$PWD\RoAnalyzer-$v.zip"; Remove-Item $out -ErrorAction SilentlyContinue; $src = (Resolve-Path RoAnalyzer).Path; $zip = [IO.Compression.ZipFile]::Open($out, 'Create'); Get-ChildItem $src -Recurse -File | Where-Object { $_.FullName -notlike "$src\test\*" } | ForEach-Object { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $_.FullName.Substring($src.Length + 1).Replace('\', '/')) }; $zip.Dispose()
```

## Before going fully Public

- **Rotility**: RoAnalyzer reads Rotility's public item pages (their API is invite-only). That's fine for you,
  but with many users it adds load to their site. Ask Rotility first, or publish **Unlisted**.
- **Don't** use Roblox's logo or say the extension is official. The listing text already says it isn't affiliated.
- Rejections usually come from vague permission justifications or a missing privacy policy. Both are covered here.
