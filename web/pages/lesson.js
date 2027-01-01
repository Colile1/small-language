/**
 * File: lesson.js
 * Purpose: One lesson: the explanation, the task and the answer to "is it right?".
 * Author: Colile
 */

const id = new URLSearchParams(location.search).get("id") ?? "";
const draft = `lesson.${id}`;
const editor = makeEditor(byId("editor"), byId("messages"), (text) => { drafts.write(draft, text); clearChildren(byId("result")); });

/** Fill the page. Inputs: the lesson from the server. */
function show(lesson) {
  document.title = `${lesson.title} - colile's_small_language`;
  byId("number").textContent = `Lesson ${lesson.number} of ${lesson.of}`;
  byId("title").textContent = lesson.title;
  byId("text").replaceChildren(...lesson.teach.map((part) => (part.code ? make("pre", { className: "code", textContent: part.code }) : make("p", { textContent: part }))));
  byId("task").textContent = lesson.task;
  byId("hint").textContent = lesson.hint;
  byId("answer").textContent = lesson.answer;
  editor.setValue(drafts.read(draft) ?? lesson.mine ?? lesson.start);
  byId("teach").hidden = byId("work").hidden = false;
}

/** Say whether the answer is right, and what to do next. */
async function showResult(lesson, { passed, message, saved }) {
  const verdict = make("p", { className: `verdict ${passed ? "positive" : "unclear"}`, textContent: `${passed ? "Right! " : "Not yet. "}${message}` });
  const parts = [verdict];
  if (passed) {
    if (!saved && !(await person)) parts.push(make("p", { className: "hint", textContent: "Log in if you want this lesson to be remembered." }));
    parts.push(make("p", {}, lesson.next
      ? make("a", { className: "btn-secondary", href: `lesson.html?id=${lesson.next}`, textContent: "Next lesson" })
      : make("a", { className: "btn-secondary", href: "editor.html", textContent: "Open the editor" })));
  }
  byId("result").replaceChildren(...parts);
}

async function start() {
  const lesson = await call(`/api/lessons/${encodeURIComponent(id)}`);
  show(lesson);
  const work = (button, action) => whileBusy(byId(button), byId("run-error"), action);
  const run = () => work("run", async () => {
    const report = await call("/api/run", "POST", { source: editor.value });
    clearChildren(byId("result"));
    editor.showProblem(report.problem);
    showOutput(byId("output"), report);
  });
  byId("run").addEventListener("click", run);
  editor.onRun(run);
  byId("check").addEventListener("click", () => work("check", async () => {
    const result = await call(`/api/lessons/${lesson.id}/check`, "POST", { source: editor.value });
    editor.showProblem(result.report.problem);
    showOutput(byId("output"), result.report);
    await showResult(lesson, result);
  }));
  byId("again").addEventListener("click", () => {
    if (!window.confirm("Replace your program with the one the lesson started with?")) return;
    drafts.remove(draft);
    clearChildren(byId("result"));
    clearChildren(byId("output"));
    editor.setValue(lesson.start);
  });
}

start().catch((error) => showBanner(byId("banner"), error.message));
