# colile's_small_language

A beginner's programming language with a web editor and twelve lessons. It finds mistakes before a program runs and explains them in plain words. The command is called `small`, and program files end in `.small`.

**Try it: https://colile1.github.io/small-language/**

![The editor marks a misspelled name, says that it does not exist, and suggests the right one](docs/editor.png)

```
learners = [{name = "Colile", mark = 72}, {name = "Naledi", mark = 48}]

passed learner = learner.mark >= 50

show keep passed learners
```

## Two versions

| | On GitHub Pages | On your own computer |
|---|---|---|
| Editor, lessons and guide | Yes | Yes |
| Programs run | In your browser | On the server |
| Saved | In your browser; clearing its data deletes it | In an account |
| Without internet | Works after the first visit | Works on that computer |
| To install | Nothing | See below |

Both use the same language, lessons and pages. In both you can:

- share a program with a link. The program is inside the link, and no server gets it
- download one program, or all your work, and open it in another browser

The public site has no accounts, cookies or visitor counting. GitHub builds both versions after every push, tests them, and publishes the first one only when every test passes.

## Start it on your own computer

Needs GHC 9.2 or newer with cabal, and Node 22.13 or newer. Made with GHC 9.6.7 and Node 22.20 on Windows. Nothing else is downloaded.

```
npm run setup
npm start
```

Open http://127.0.0.1:8200. Ctrl+C stops it.

- **Editor:** explains mistakes while you type, runs the program and shows the types it worked out.
- **Lessons:** each explains one idea and checks your answer by running it.
- **Account:** only needed to save programs and finished lessons. It asks for a name and a password, nothing else.

Accounts and programs are in `local/small.db`. To make a backup, stop the server and copy that file. If somebody forgets a password, `npm run password -- <name>` gives a new one.

Without the web part:

```
cabal run small -- run samples/marks.small
cabal run small -- types samples/marks.small
```

## Results

| Check | Result |
|---|---|
| Random programs printed and read again | 50,000 of 50,000 the same |
| Random programs the checker accepted, then ran | 8,659, none failed because of a type |
| Random typed programs, virtual machine compared with a simple interpreter | 50,000 of 50,000 equal |
| Mistakes that must give a certain message | 25 of 25 |
| Bugs planted in the language | 4 of 4 caught |
| Web tests: limits, accounts, saved programs, lessons, broken requests, browser version | 59 of 59 |
| Walks through the site in Chromium, Firefox and WebKit (the engine of Safari): editor, files, links, keyboard only, without internet, a new version | 12 of 12 in each |
| Walk through the version with accounts, in Chromium | 1 of 1 |
| Accessibility problems found by axe on every page, computer and phone size | 0 |
| 30 learners press Run at the same moment, five times | All 150 answers right; half within 1.3 seconds, the slowest 3.1 |

The last row was measured on one laptop that was both the server and the learners.

An automatic check finds only part of all accessibility problems. Nobody has tried the site with a screen reader yet.

Whether beginners understand the messages and the lessons has not been tested. That needs people.

## Check it yourself

```
cabal test
npm test
```

[web/walk](web/walk/README.md) explains how to walk through the site in a browser. One of the 59 web tests needs `local/small.wasm`, which GitHub builds. Without that file it is skipped here, but always runs there.

## Limits

- **Accounts on one computer only.** The server listens on this computer only. To let others in, put an HTTPS proxy in front and set `SMALL_SECURE=1`; without HTTPS, passwords cross the network unprotected. This has not been tried. See [web/README.md](web/README.md).
- **Behind a proxy, all visitors look like one address,** so they share the limits on new accounts and wrong passwords.
- A program is stopped after 5,000,000 steps, about 4 seconds or 256 MB. On Pages the time is 8 seconds. The server runs four at a time; the others wait.
- A program has at most 20,000 letters, and an account at most 100 programs.

## Folders

| Folder | Purpose |
|---|---|
| `src` | The language |
| `app` | Command line |
| `web` | Web server, pages and lessons |
| `samples` | Example programs |
| `test` | Random and written tests of the language |
| `docs` | [Language guide](docs/GUIDE.md) |
