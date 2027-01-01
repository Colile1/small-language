# pages

`theme.css` and `common.js` are Colile's house style and stay unchanged. This project's own additions are in `small.css`.

| Page | Script | Purpose |
|---|---|---|
| `index.html` | `home.js` | What this is, and a mistake to fix at once |
| `editor.html` | `editor-page.js` | Write, run, save and share a program |
| `lessons.html` | `lessons.js` | The list of lessons and how far you are |
| `lesson.html` | `lesson.js` | One lesson |
| `programs.html` | `programs.js` | Saved programs, and taking all work to another computer |
| `guide.html` | `guide.js` | Shows `docs/GUIDE.md` |
| `account.html` | `account.js` | Log in, make, change or delete an account |
| `about.html`, `privacy.html` | | What it is, what it needs, and what it knows about you |
| `404.html` | | For a wrong address |

Shared scripts:

- `page.js`: calling the server, who is logged in, drafts
- `editor.js`, `colours.js`: the editor; `results.js`: mistakes and output
- `files.js`: downloads and opening files; `share.js`: a program inside a link

An element with `data-only="browser"` or `data-only="server"` is shown in that version only. The navigation and footer are written in every page; `web/test/pages.test.js` checks that they are the same.

`app.webmanifest` and the icons are for installing the site. `web/tools/icons.js` draws the icons.

The server forbids scripts and styles written inside a page, so keep them in files.
