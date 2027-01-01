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

/** Drafts live in this browser only. Everything is removed when somebody logs out, for shared computers. */
const drafts = {
  read: (key) => { try { return localStorage.getItem(`small.${key}`); } catch { return null; } },
  write: (key, text) => { try { localStorage.setItem(`small.${key}`, text); } catch { /* A full or closed store only costs the draft. */ } },
  remove: (key) => { try { localStorage.removeItem(`small.${key}`); } catch { /* The same. */ } },
  clear: () => { try { Object.keys(localStorage).filter((key) => key.startsWith("small.")).forEach((key) => localStorage.removeItem(key)); } catch { /* The same. */ } },
};

async function logOut() {
  await call("/api/account/logout", "POST");
  drafts.clear();
  location.assign("account.html");
}

const me = call("/api/me").catch(() => ({ name: null, accounts: true }));
/** Who is logged in: a promise of a name, or null for a visitor. */
const person = me.then(({ name }) => name);
/** Whether this is the version without a server, which saves everything in the browser. */
const inBrowser = me.then(({ accounts }) => !accounts);

document.addEventListener("DOMContentLoaded", async () => {
  const place = document.querySelector(".person");
  const name = await person;
  if (await inBrowser) return place.append(make("span", { className: "muted", textContent: "Saved in this browser" }));
  if (!name) return place.append(make("a", { href: "account.html", textContent: "Log in" }));
  const leave = make("button", { type: "button", className: "btn-link", textContent: "Log out" });
  leave.addEventListener("click", () => logOut().catch((error) => { leave.textContent = error.message; }));
  return place.append(make("span", { textContent: name }), leave);
});
