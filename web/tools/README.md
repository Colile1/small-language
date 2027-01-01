# tools

- `build.js` (`npm run setup`): builds the Haskell program and copies it to `local`. Stop the server first.
- `site.js` (`npm run site`): puts the browser version together in `local/site`. It needs `local/small.wasm`, which GitHub builds.
- `static-page.js`: turns one page into its version without a server
- `icons.js`: draws the icons again after a change: `node web/tools/icons.js`
- `password.js` (`npm run password -- <name>`): gives an account a new password when its owner forgot the old one, and shows it once
