# walk

Walks through the site in a real browser, like a reader. GitHub does this in Chromium, Firefox and WebKit (the engine of Safari) before every publishing.

- `site.walk.js`: every page on a computer and a phone, the editor, files, links and lessons of the browser version
- `offline.walk.js`: the site without internet, and how a new version arrives
- `server.walk.js`: the version with accounts
- `helper.js`: starts a browser and a copy of GitHub Pages, and collects errors, requests to other addresses and accessibility problems

## Run it

Once, to fetch [Playwright](https://playwright.dev) and [axe](https://github.com/dequelabs/axe-core) into `local/walk` (23 MB):

```
npm run walk:setup
```

Then, with Chrome already installed:

```
CHANNEL=chrome npm run walk
```

In PowerShell: `$env:CHANNEL="chrome"; npm run walk`. `msedge` works too.

It needs `local/small.wasm`, which GitHub builds, and `npm run setup`. For Firefox or WebKit, first run `local/walk/node_modules/.bin/playwright install firefox`, then set `BROWSER=firefox` and leave `CHANNEL` out.
