# server

The path of a request: `server.js`, `http.js`, `api.js`, then the part that does the work.

- `server.js`: puts the parts together and answers requests
- `http.js`: reads requests, writes answers, refuses requests from other websites
- `api.js`: every address under `/api`, and who may use it
- `language.js`: starts the Haskell program, a few at a time, and kills one that does not stop
- `accounts.js`: names, passwords and logins
- `programs.js`: programs saved in an account
- `work.js`: all work of one person as one file
- `store.js`: the SQLite database; the only file with SQL
- `limiter.js`: slows down whoever asks too often
- `files.js`: pages, the guide and the samples
- `problem.js`: a refusal the reader should see
- `config.js`: settings
- `limits.js`: how much is allowed

`api.js`, `programs.js`, `work.js`, `limiter.js`, `limits.js`, `problem.js` and `http.js` are also part of the browser version, so they use nothing that only Node has when they start.
