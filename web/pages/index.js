/**
 * File: index.js
 * Purpose: The editor page: write, run and save a program.
 * Author: Colile
 */

const welcome = "-- Press Run to see what this program shows.\nname = \"Naledi\"\ndouble x = x * 2\n\nshow \"Hello, \" & name\nshow double 21\n";

/** The saved program that is open ({ id, name, changed }), or null for a new one. */
let open = null;
/** Whether there is output on the page that a change makes old. */
let hasRun = false;
/** The text as it was opened or last saved, to know whether something would be lost. */
let unchanged = "";

const editor = makeEditor(byId("editor"), byId("messages"), (text) => { if (!open) drafts.write("draft", text); byId("old-output").hidden = !hasRun; showSaveState(); });
const edited = () => editor.value !== unchanged;
const mayReplace = () => !edited() || window.confirm("Your changes are not saved. Replace them?");

/** Put a text in the editor. Inputs: the text, the saved program it belongs to. */
function load(text, program = null) {
  open = program;
  unchanged = text;
  editor.setValue(text);
  byId("name").value = program?.name ?? "";
  byId("copy").hidden = !program;
  history.replaceState(null, "", program ? `index.html?program=${program.id}` : "index.html");
  showSaveState();
}

async function showSaveState() {
  const name = await person;
  byId("save-form").hidden = !name;
  if (!name) {
    byId("save-state").replaceChildren(make("a", { href: "account.html?next=index.html", textContent: "Log in or make an account" }), " to save programs. Until then, this browser keeps your latest one.");
  } else if (open) {
    byId("save-state").textContent = edited() ? `${open.name} has changes that are not saved.` : `${open.name} is saved.`;
  } else {
    byId("save-state").textContent = "This program is not saved yet.";
  }
}

const runProgram = () => whileBusy(byId("run"), byId("run-error"), async () => {
  const report = await call("/api/run", "POST", { source: editor.value });
  editor.showProblem(report.problem);
  showOutput(byId("output"), report);
  hasRun = true;
  byId("old-output").hidden = true;
  byId("types").hidden = report.types.length === 0;
  const table = buildTable(report.types.map(({ name, type }) => ({ Name: name, Type: type })));
  byId("types-table").replaceChildren(...(table ? [table] : []));
});

/** Save the program. Inputs: whether to make a new one even when a saved one is open. */
const save = (asCopy) => whileBusy(byId(asCopy ? "copy" : "save"), byId("save-error"), async () => {
  const name = byId("name").value;
  const source = editor.value;
  open = open && !asCopy
    ? await call(`/api/programs/${open.id}`, "PUT", { name, source, seen: open.changed })
    : await call("/api/programs", "POST", { name, source });
  unchanged = source;
  drafts.remove("draft");
  byId("name").value = open.name;
  byId("copy").hidden = false;
  history.replaceState(null, "", `index.html?program=${open.id}`);
  await showSaveState();
});

async function fillSamples() {
  const samples = await call("/api/samples");
  const list = byId("samples");
  list.append(...samples.map(({ name }) => make("option", { value: name, textContent: name })));
  list.addEventListener("change", () => {
    const sample = samples.find(({ name }) => name === list.value);
    list.value = "";
    if (sample && mayReplace()) { load(sample.source); drafts.write("draft", sample.source); }
  });
}

/** Open the program in the address, the latest draft, or the welcome program. */
async function start() {
  const id = new URLSearchParams(location.search).get("program");
  if (!id) return load(drafts.read("draft") ?? welcome);
  try {
    const { source, ...program } = await call(`/api/programs/${encodeURIComponent(id)}`);
    return load(source, program);
  } catch (error) {
    load(drafts.read("draft") ?? welcome);
    return showBanner(byId("run-error"), error.message);
  }
}

byId("run").addEventListener("click", runProgram);
editor.onRun(runProgram);
byId("new").addEventListener("click", () => { if (mayReplace()) { drafts.remove("draft"); load(""); editor.focus(); } });
byId("save-form").addEventListener("submit", (event) => { event.preventDefault(); save(false); });
byId("copy").addEventListener("click", () => save(true));
// A new program is kept as a draft, so only a saved one with changes can lose something.
window.addEventListener("beforeunload", (event) => { if (open && edited()) event.preventDefault(); });

start();
fillSamples().catch((error) => showBanner(byId("run-error"), error.message));
