/**
 * File: editor-page.js
 * Purpose: The editor page: write, run, save, share and download a program.
 * Author: Colile
 */

const welcome = "-- Press Run to see what this program shows.\nname = \"Naledi\"\ndouble x = x * 2\n\nshow \"Hello, \" & name\nshow double 21\n";
const mostFileBytes = 200_000;

/** The saved program that is open ({ id, name, changed }), or null for a new one. */
let open = null;
/** Whether the program came from a link. It is kept apart, so the reader's own draft stays as it is. */
let linked = false;
/** The text that can be replaced without losing anything, or null when there is none. */
let unchanged = "";
/** Whether there is output on the page that a change makes old. */
let hasRun = false;

const editor = makeEditor(byId("editor"), byId("messages"), (text) => { keepDraft(text); byId("old-output").hidden = !hasRun; clearChildren(byId("share-result")); showSaveState(); });
const edited = () => editor.value !== unchanged;

/** Remember a program that is not saved yet. */
function keepDraft(text) {
  if (open) return;
  if (linked) tabDrafts.write("linked", text); else drafts.write("draft", text);
}

/** Whether the program on the page, and the draft behind it, may be replaced. */
function mayReplace() {
  const loses = (edited() && editor.value.trim() !== "") || (linked && drafts.read("draft"));
  return !loses || window.confirm("This replaces a program that is not saved. Go on?");
}

/**
 * Put a program in the editor.
 * Inputs: the text; { program: the saved one it belongs to, name, fromLink, replaceable: whether it exists somewhere else }.
 */
function load(text, { program = null, name = "", fromLink = false, replaceable = true } = {}) {
  open = program;
  linked = fromLink;
  unchanged = replaceable ? text : null;
  if (!linked) tabDrafts.remove("linked");
  editor.setValue(text);
  byId("name").value = program?.name ?? name;
  byId("copy").hidden = !program;
  byId("from-link").hidden = !linked;
  clearChildren(byId("share-result"));
  clearChildren(byId("save-error"));
  history.replaceState(null, "", program ? `editor.html?program=${program.id}` : "editor.html");
  showSaveState();
}

/** Replace the program by a new one that is not saved. Inputs: the text, a name for it. */
function startNew(text, name = "") {
  load(text, { name });
  keepDraft(text);
}

const loadDraft = () => { const draft = drafts.read("draft"); load(draft ?? welcome, { replaceable: draft === null }); };

async function showSaveState() {
  const name = await person;
  byId("save-form").hidden = !name;
  if (!name) {
    byId("save-state").replaceChildren(make("a", { href: "account.html?next=editor.html", textContent: "Log in or make an account" }), " to save programs. Until then, this browser keeps your latest one.");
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
  byId("types-table").replaceChildren(plainTable(["Name", "Type"], report.types.map(({ name, type }) => [name, type])));
});

/** Save the program. Inputs: whether to make a new one even when a saved one is open. */
const save = (asCopy) => whileBusy(byId(asCopy ? "copy" : "save"), byId("save-error"), async () => {
  const name = byId("name").value;
  const source = editor.value;
  const program = open && !asCopy
    ? await call(`/api/programs/${open.id}`, "PUT", { name, source, seen: open.changed })
    : await call("/api/programs", "POST", { name, source });
  if (!open) (linked ? tabDrafts : drafts).remove(linked ? "linked" : "draft");
  open = program;
  linked = false;
  unchanged = source;
  byId("name").value = open.name;
  byId("copy").hidden = false;
  byId("from-link").hidden = true;
  history.replaceState(null, "", `editor.html?program=${open.id}`);
  await showSaveState();
});

/** Make a link to this program, copy it when the browser allows that, and show it. */
const share = () => whileBusy(byId("share"), byId("save-error"), async () => {
  const link = await linkTo(editor.value);
  const copied = await navigator.clipboard?.writeText(link).then(() => true, () => false);
  const field = make("input", { type: "text", id: "link", value: link, readOnly: true });
  const notes = [copied ? "The link is copied." : "Copy this link.", "Everybody who gets it can read the whole program. Later changes are not in it."];
  if (link.length > longLink) notes.push("This link is long, and some apps cut long links. Downloading the program as a file is safer.");
  byId("share-result").replaceChildren(make("p", { className: "hint", textContent: notes.join(" ") }), make("div", { className: "field-group grow" }, make("label", { htmlFor: "link", textContent: "Link to this program" }), field));
  if (!copied) field.select();
});

async function fillSamples() {
  const samples = await call("/api/samples");
  const list = byId("samples");
  list.append(...samples.map(({ name }) => make("option", { value: name, textContent: name })));
  list.addEventListener("change", () => {
    const sample = samples.find(({ name }) => name === list.value);
    list.value = "";
    if (sample && mayReplace()) startNew(sample.source);
  });
}

/** Open the program in the link or the address, the one from an earlier link, the latest draft, or the welcome program. */
async function start() {
  const packed = packedHere();
  const id = new URLSearchParams(location.search).get("program");
  const earlier = tabDrafts.read("linked");
  try {
    if (packed) {
      const text = await unpack(packed);
      load(text, { fromLink: true });
      return tabDrafts.write("linked", text);
    }
    if (!id) return earlier === null ? loadDraft() : load(earlier, { fromLink: true, replaceable: false });
    const { source, ...program } = await call(`/api/programs/${encodeURIComponent(id)}`);
    return load(source, { program });
  } catch (error) {
    loadDraft();
    return showBanner(byId("run-error"), error.message);
  }
}

byId("run").addEventListener("click", runProgram);
editor.onRun(runProgram);
byId("new").addEventListener("click", () => { if (mayReplace()) { startNew(""); drafts.remove("draft"); editor.focus(); } });
byId("own").addEventListener("click", () => { if (!edited() || window.confirm("Your changes to the program from the link are not saved. Go on?")) loadDraft(); });
byId("save-form").addEventListener("submit", (event) => { event.preventDefault(); save(false); });
byId("copy").addEventListener("click", () => save(true));
byId("share").addEventListener("click", share);
byId("download").addEventListener("click", () => download(fileName(byId("name").value), editor.value));
onFile(byId("open-file"), byId("file"), byId("run-error"), async (file) => {
  const text = await readText(file, mostFileBytes);
  if (mayReplace()) startNew(text, file.name.replace(/\.[^.]*$/, "").slice(0, 60));
});
// A new program is kept as a draft, so only a saved one with changes can lose something.
window.addEventListener("beforeunload", (event) => { if (open && edited()) event.preventDefault(); });
// A link opened in this same tab changes only the part after #, which does not load the page again.
window.addEventListener("hashchange", () => { if (packedHere() && ((!open && !linked) || !edited() || mayReplace())) start(); });

start();
fillSamples().catch((error) => showBanner(byId("run-error"), error.message));
