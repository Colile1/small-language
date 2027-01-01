/**
 * File: programs.js
 * Purpose: The saved programs, and taking all work to another computer.
 * Author: Colile
 */

const mostWorkBytes = 10_000_000; // the same as in web/server/http.js

/** One row. Inputs: the program. Output: what goes in its cells. */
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
  return [
    make("a", { href: `editor.html?program=${id}`, textContent: name }),
    new Date(changed).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" }),
    remove,
  ];
}

async function showList() {
  const list = byId("list");
  if (!(await person)) {
    list.replaceChildren(make("p", { className: "hint" }, make("a", { href: "account.html?next=programs.html", textContent: "Log in or make an account" }), " to save programs."));
    return;
  }
  byId("work").hidden = false;
  const programs = await call("/api/programs");
  if (programs.length === 0) {
    list.replaceChildren(make("p", { className: "hint" }, "Nothing saved yet. Write a program in the ", make("a", { href: "editor.html", textContent: "editor" }), " and press Save."));
    return;
  }
  list.replaceChildren(plainTable(["Name", "Last saved", "Action"], programs.map(row)));
}

/** Say what loading did. Input: the answer of the server. Output: sentences. */
function describe({ added, same, renamed, lessons }) {
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return [
    `Added: ${count(added, "program", "programs")} and ${count(lessons, "finished lesson", "finished lessons")}.`,
    same > 0 ? `Already here: ${count(same, "program", "programs")}.` : "",
    ...renamed.map(({ from, to }) => `You already had another program called ${from}, so the new one is called ${to}.`),
  ].filter(Boolean).join(" ");
}

byId("take").addEventListener("click", () => whileBusy(byId("take"), byId("work-error"), async () => {
  const work = await call("/api/work");
  download(`small-language-work-${new Date().toLocaleDateString("sv")}.json`, JSON.stringify(work, null, 1), "application/json");
}));
onFile(byId("bring"), byId("work-file"), byId("work-error"), async (file) => {
  clearChildren(byId("work-result"));
  const text = await readText(file, mostWorkBytes);
  let work;
  try { work = JSON.parse(text); } catch { throw new Error(`${file.name} was not made with "Download my work".`); }
  const result = await call("/api/work", "POST", work);
  byId("work-result").replaceChildren(make("p", { className: "hint", textContent: describe(result) }));
  await showList();
});
byId("forget").addEventListener("click", () => {
  if (!window.confirm("Delete all programs, finished lessons and drafts from this browser? This cannot be undone.")) return;
  forgetEverything();
  location.reload();
});

showList().catch((error) => showBanner(byId("banner"), error.message));
