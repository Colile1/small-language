# pages

`theme.css` and `common.js` are Colile's house style and stay unchanged. This project's own additions are in `small.css`.

| Page | Script | Purpose |
|---|---|---|
| `index.html` | `index.js` | Write, run and save a program |
| `lessons.html` | `lessons.js` | The list of lessons and how far you are |
| `lesson.html` | `lesson.js` | One lesson |
| `programs.html` | `programs.js` | Saved programs |
| `guide.html` | `guide.js` | Shows `docs/GUIDE.md` |
| `account.html` | `account.js` | Log in, make, change or delete an account |

Shared: `page.js` (calling the server, who is logged in, drafts) and `editor.js` (the editor and its messages).

The server forbids scripts and styles written inside a page, so keep them in files.
