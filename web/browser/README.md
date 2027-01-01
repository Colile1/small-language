# browser

The version for GitHub Pages, which has no server. The language runs in the learner's browser as WebAssembly, and programs and finished lessons are saved there too. There are no accounts.

- `call.js`: sends the pages' requests to `main.js` instead of a server
- `main.js`: answers them with the same `api.js`, rules and lessons as the server
- `language.js`, `worker.js`: run a program away from the page, and stop it when it takes too long
- `wasi.js`: what the WebAssembly program may ask for: one text in, one text out, a clock and random numbers
- `store.js`: saves in the browser

`web/tools/site.js` puts the site together. `.github/workflows/pages.yml` builds, tests and publishes it after every push.
