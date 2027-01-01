/**
 * File: programs.js
 * Purpose: The programs saved in an account.
 * Author: Colile
 */

/** One row. Inputs: the program. Output: a table row. */
function row({ id, name, changed }) {
  const remove = make("button", { type: "button", className: "btn-link", textContent: "Delete" });
  remove.setAttribute("aria-label", `Delete ${name}`);
  remove.addEventListener("click", async () => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    try {
      await call(`/api/programs/${id}`, "DELETE");
      await showList();
    } catch (error) {
      showBanner(byId("banner"), error.message);
    }
  });
  return make("tr", {},
    make("td", {}, make("a", { href: `index.html?program=${id}`, textContent: name })),
    make("td", { textContent: new Date(changed).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" }) }),
    make("td", {}, remove));
}

async function showList() {
  const list = byId("list");
  if (!(await person)) {
    list.replaceChildren(make("p", { className: "hint" }, make("a", { href: "account.html?next=programs.html", textContent: "Log in or make an account" }), " to save programs."));
    return;
  }
  const programs = await call("/api/programs");
  if (programs.length === 0) {
    list.replaceChildren(make("p", { className: "hint" }, "Nothing saved yet. Write a program in the ", make("a", { href: "index.html", textContent: "editor" }), " and press Save."));
    return;
  }
  const heads = ["Name", "Last saved", "Action"].map((text) => make("th", { scope: "col", textContent: text }));
  list.replaceChildren(make("table", { className: "data-table plain" }, make("thead", {}, make("tr", {}, ...heads)), make("tbody", {}, ...programs.map(row))));
}

inBrowser.then((yes) => { byId("where").hidden = !yes; });
showList().catch((error) => showBanner(byId("banner"), error.message));
