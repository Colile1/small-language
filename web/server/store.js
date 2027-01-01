/**
 * File: store.js
 * Purpose: Keep accounts, logins, programs and finished lessons in one SQLite file. No rules live here.
 * Author: Colile
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

const tables = `
  CREATE TABLE IF NOT EXISTS account (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, password TEXT NOT NULL, created INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS login (
    code TEXT PRIMARY KEY, account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, ends INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS program (
    id INTEGER PRIMARY KEY AUTOINCREMENT, account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE,
    name TEXT NOT NULL, source TEXT NOT NULL, changed INTEGER NOT NULL, UNIQUE (account, name)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS lesson (
    account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, lesson TEXT NOT NULL,
    source TEXT NOT NULL, finished INTEGER NOT NULL, PRIMARY KEY (account, lesson)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS login_account ON login (account);
`;

/** Open the database, making it when needed. Inputs: path, or ":memory:". Output: named actions on it. */
export function openStore(path) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // secure_delete overwrites removed rows, so a deleted account does not stay readable in the file.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000;");
  db.exec(tables);

  const one = (sql) => { const s = db.prepare(sql); return (...values) => s.get(...values); };
  const all = (sql) => { const s = db.prepare(sql); return (...values) => s.all(...values); };
  const change = (sql) => { const s = db.prepare(sql); return (...values) => Number(s.run(...values).changes); };

  const addProgram = one("INSERT INTO program (account, name, source, changed) VALUES (?, ?, ?, ?) RETURNING id, name, changed");
  const finishLesson = change("INSERT INTO lesson (account, lesson, source, finished) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET source = excluded.source");

  return {
    addAccount: change("INSERT INTO account (name, password, created) VALUES (?, ?, ?) ON CONFLICT DO NOTHING"),
    accountByName: one("SELECT id, name, password FROM account WHERE name = ?"),
    accountById: one("SELECT id, name, password FROM account WHERE id = ?"),
    setPassword: change("UPDATE account SET password = ? WHERE id = ?"),
    removeAccount: change("DELETE FROM account WHERE id = ?"),

    addLogin: change("INSERT INTO login (code, account, ends) VALUES (?, ?, ?)"),
    accountByLogin: one("SELECT account.id, account.name FROM login JOIN account ON account.id = login.account WHERE login.code = ? AND login.ends > ?"),
    removeLogin: change("DELETE FROM login WHERE code = ?"),
    removeLogins: change("DELETE FROM login WHERE account = ?"),
    removeOldLogins: change("DELETE FROM login WHERE ends <= ?"),

    // Every action on a program names its owner, so a guessed number never opens somebody else's.
    programs: all("SELECT id, name, changed FROM program WHERE account = ? ORDER BY changed DESC, id DESC"),
    countPrograms: one("SELECT count(*) AS n FROM program WHERE account = ?"),
    program: one("SELECT id, name, source, changed FROM program WHERE account = ? AND id = ?"),
    programByName: one("SELECT id FROM program WHERE account = ? AND name = ?"),
    addProgram,
    changeProgram: one("UPDATE program SET name = ?, source = ?, changed = ? WHERE account = ? AND id = ? RETURNING id, name, changed"),
    removeProgram: change("DELETE FROM program WHERE account = ? AND id = ?"),

    lessons: all("SELECT lesson, source, finished FROM lesson WHERE account = ?"),
    finishLesson,

    /** Add many programs and finished lessons, all of them or none. */
    addWork(account, programs, lessons) {
      db.exec("BEGIN IMMEDIATE");
      try {
        for (const { name, source, changed } of programs) addProgram(account, name, source, changed);
        for (const { lesson, source, finished } of lessons) finishLesson(account, lesson, source, finished);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },

    close: () => db.close(),
  };
}
