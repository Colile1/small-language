# web

The web editor, lessons and accounts. Plain Node without dependencies, and plain pages without a build step.

| Folder | Purpose |
|---|---|
| `server` | Answers requests, runs programs, keeps accounts |
| `lessons` | The lessons, and how an answer is checked |
| `pages` | What the browser gets |
| `browser` | The version for GitHub Pages, which needs no server |
| `tools` | `npm run setup`, `npm run password` and `npm run site` |
| `test` | Tests without a browser |
| `walk` | Tests in real browsers |

`start.js` starts the server.

## Settings

Set these in the environment. None is needed on your own computer.

| Name | Meaning | Without it |
|---|---|---|
| `SMALL_PORT` | Port | 8200 |
| `SMALL_HOST` | Address to listen on | 127.0.0.1, this computer only |
| `SMALL_DATABASE` | File with accounts and programs | `local/small.db` |
| `SMALL_SECURE` | `1` when an HTTPS proxy is in front | Off |

Limits, such as the number of programs that run at once, are in `server/limits.js`.
