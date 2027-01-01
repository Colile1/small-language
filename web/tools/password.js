/**
 * File: password.js
 * Purpose: Give an account a new password when its owner forgot the old one:  npm run password -- <name>
 * Author: Colile
 */
import { randomInt } from "node:crypto";
import { hashPassword } from "../server/accounts.js";
import { readConfig } from "../server/config.js";
import { openStore } from "../server/store.js";

const letters = "abcdefghjkmnpqrstuvwxyz23456789"; // without letters that look alike

/** Set a random password, end all logins of the account and print the password once. */
async function main() {
  const name = process.argv[2];
  if (!name) {
    console.error("Usage: npm run password -- <name>");
    process.exit(1);
  }
  const store = openStore(readConfig().database);
  const account = store.accountByName(name);
  if (!account) {
    console.error(`There is no account called ${name}.`);
    process.exit(1);
  }
  const password = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join("")).join("-");
  store.setPassword(await hashPassword(password), account.id);
  store.removeLogins(account.id);
  store.close();
  console.log(`New password for ${account.name}: ${password}`);
}

await main();
