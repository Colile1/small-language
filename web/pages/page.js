/**
 * File: page.js
 * Purpose: Shared by every page: building elements, calling the server, who is logged in, and drafts.
 * Author: Colile
 */

/** Build an element. Inputs: tag, properties, children. */
function make(tag, properties = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

const byId = (id) => document.getElementById(id);

/** Build a table. Inputs: the titles of its columns, its rows as lists of texts and elements. */
function plainTable(heads, rows) {
  const cells = (row) => make("tr", {}, ...row.map((cell) => make("td", {}, cell)));
  return make("table", { className: "data-table plain" },
    make("thead", {}, make("tr", {}, ...heads.map((text) => make("th", { scope: "col", textContent: text })))),
    make("tbody", {}, ...rows.map(cells)));
}

/** Call the server. When a login has ended, go to the account page and come back afterwards. */
async function call(path, method = "GET", body = undefined) {
  try {
    return await apiCall(path, method === "GET" ? {} : { method, body: body ?? {} });
  } catch (error) {
    if (error.message === "Log in first.") goToAccount();
    // The browser's own words for "no connection" mean little to a reader.
    throw error instanceof TypeError ? new Error("The server is not answering. Check that it is running, then try again.") : error;
  }
}

/** Open the account page, and return to this page after logging in. */
function goToAccount() {
  const here = location.pathname.split("/").pop() || "index.html";
  location.assign(`account.html?next=${encodeURIComponent(here + location.search)}`);
}

/** Keep a button from being pressed twice. Inputs: button, place for an error, the work. */
async function whileBusy(button, errors, work) {
  if (button.disabled) return;
  button.disabled = true;
  clearChildren(errors);
  try {
    await work();
  } catch (error) {
    showBanner(errors, error.message);
  } finally {
    button.disabled = false;
  }
}

/** Texts kept in the browser. A full or closed store only costs the draft. Input: a function that gives the store. */
function makeDrafts(store) {
  const attempt = (action) => { try { return action(store()) ?? null; } catch { return null; } };
  return {
    read: (key) => attempt((kept) => kept.getItem(`small.${key}`)),
    write: (key, text) => attempt((kept) => kept.setItem(`small.${key}`, text)),
    remove: (key) => attempt((kept) => kept.removeItem(`small.${key}`)),
    clear: () => attempt((kept) => Object.keys(kept).filter((key) => key.startsWith("small.")).forEach((key) => kept.removeItem(key))),
  };
}

/** Drafts of this browser, and drafts that end when this tab is closed. */
const drafts = makeDrafts(() => localStorage);
const tabDrafts = makeDrafts(() => sessionStorage);

/** Remove everything this site keeps in this browser, for shared computers. */
function forgetEverything() {
  drafts.clear();
  tabDrafts.clear();
}

async function logOut() {
  await call("/api/account/logout", "POST");
  forgetEverything();
  location.assign("account.html");
}

const me = call("/api/me").catch(() => ({ name: null, accounts: true }));
/** Who is logged in: a promise of a name, or null for a visitor. */
const person = me.then(({ name }) => name);
/** Whether this is the version without a server, which saves everything in the browser. */
const inBrowser = me.then(({ accounts }) => !accounts);

document.addEventListener("DOMContentLoaded", async () => {
  const place = document.querySelector(".person");
  const [name, browserOnly] = await Promise.all([person, inBrowser]);
  // Some sentences are true in one of the two versions only.
  for (const part of document.querySelectorAll(`[data-only=${browserOnly ? "browser" : "server"}]`)) part.hidden = false;
  if (browserOnly) return place.append(make("span", { className: "muted", textContent: "Saved in this browser" }));
  if (!name) return place.append(make("a", { href: "account.html", textContent: "Log in" }));
  const leave = make("button", { type: "button", className: "btn-link", textContent: "Log out" });
  leave.addEventListener("click", () => logOut().catch((error) => { leave.textContent = error.message; }));
  return place.append(make("span", { textContent: name }), leave);
});
