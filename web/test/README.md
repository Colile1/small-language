# test

Run with `npm test`, after `npm run setup`. Every test starts its own server with an empty database in memory, so your accounts are never touched.

- `language.test.js`: limits on time, memory and number of programs
- `accounts.test.js`: accounts, logins, guessing passwords
- `programs.test.js`: saved programs, and that they stay private
- `lessons.test.js`: every lesson, the samples and the guide
- `server.test.js`: pages, and requests that are broken or come from elsewhere
- `site.test.js`: the browser version. One test needs `local/small.wasm` and is skipped without it.
- `helper.js`: starts a server and acts as a browser
