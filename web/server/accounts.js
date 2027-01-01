/**
 * File: accounts.js
 * Purpose: The rules for accounts and logins. Passwords and login codes are never stored readable.
 * Author: Colile
 */
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Refusal } from "./problem.js";

const derive = promisify(scrypt);
const cost = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const wrong = "The name or the password is not right.";

/** Turn a password into what is stored: its salt and its hash. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password.normalize("NFC"), salt, 32, cost)).toString("hex")}`;
}

async function samePassword(password, stored) {
  const [salt, hash] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(await derive(password.normalize("NFC"), salt, 32, cost), hash);
}

/** Refuse a name that is hard to read or easy to confuse. Output: the name. */
export function goodName(name) {
  if (typeof name !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(name)) {
    throw new Refusal(400, "A name has 3 to 24 letters, digits, - or _, and starts with a letter.");
  }
  return name;
}

/** Refuse a weak password. Inputs: password, the account's name. Output: the password. */
export function goodPassword(password, name) {
  if (typeof password !== "string" || password.length < 10) throw new Refusal(400, "A password has at least 10 letters. Three or four words work well.");
  if (password.length > 200) throw new Refusal(400, "A password has at most 200 letters.");
  if (new Set(password).size < 4) throw new Refusal(400, "This password repeats the same few letters. Choose another one.");
  if (password.toLowerCase().includes(name.toLowerCase())) throw new Refusal(400, "A password cannot contain your name.");
  return password;
}

const stored = (code) => createHash("sha256").update(code).digest("hex");

/** Inputs: the store, days a login lasts, a clock. Output: the actions on accounts. */
export function makeAccounts(store, { loginDays }, now = Date.now) {
  // Checked when a name does not exist, so that the time taken does not reveal which names do.
  const nobody = hashPassword(randomBytes(16).toString("hex"));

  function logIn(id) {
    const code = randomBytes(32).toString("base64url");
    store.removeOldLogins(now());
    store.addLogin(stored(code), id, now() + loginDays * 86_400_000);
    return code;
  }

  async function confirm(id, password) {
    const account = store.accountById(id);
    if (typeof password !== "string" || !account || !(await samePassword(password.slice(0, 200), account.password))) throw new Refusal(403, "The password is not right.");
    return account;
  }

  return {
    /** Make an account. Output: { name, code }, where code is the new login. */
    async register(name, password) {
      const hash = await hashPassword(goodPassword(password, goodName(name)));
      if (!store.addAccount(name, hash, now())) throw new Refusal(409, "This name is taken. Choose another one.");
      return { name, code: logIn(store.accountByName(name).id) };
    },

    /** Log in. Output: { name, code }. */
    async enter(name, password) {
      if (typeof name !== "string" || typeof password !== "string") throw new Refusal(400, "Fill in your name and password.");
      const account = store.accountByName(name);
      const right = await samePassword(password.slice(0, 200), account?.password ?? await nobody);
      if (!account || !right) throw new Refusal(401, wrong);
      return { name: account.name, code: logIn(account.id) };
    },

    /** Who a login belongs to. Output: { id, name } or undefined. */
    who: (code) => (code ? store.accountByLogin(stored(code), now()) : undefined),
    leave: (code) => store.removeLogin(stored(code)),

    /** Change a password and end every login, also on other computers. Output: a new login. */
    async changePassword(id, old, fresh) {
      const account = await confirm(id, old);
      store.setPassword(await hashPassword(goodPassword(fresh, account.name)), id);
      store.removeLogins(id);
      return logIn(id);
    },

    /** Delete an account with everything in it. */
    async remove(id, password) {
      await confirm(id, password);
      store.removeAccount(id);
    },
  };
}
