/**
 * File: home.js
 * Purpose: The home page: a mistake to fix at once, and the way to the next lesson.
 * Author: Colile
 */

const puzzle = "total = 5\nshow totl\n";

/** Offer the first lesson that is not finished. */
async function showNext() {
  const lessons = await call("/api/lessons");
  const done = lessons.filter((lesson) => lesson.finished).length;
  const next = lessons.find((lesson) => !lesson.finished);
  if (done === 0) return;
  byId("progress").textContent = `You finished ${done} of ${lessons.length} lessons.`;
  byId("next").textContent = next ? `Go on with lesson ${lessons.indexOf(next) + 1}: ${next.title}` : "See all lessons";
  byId("next").href = next ? `lesson.html?id=${next.id}` : "lessons.html";
}

/** Let the reader fix a program with a mistake in it. */
function startPuzzle() {
  const editor = makeEditor(byId("editor"), byId("messages"), () => clearChildren(byId("result")), 3);
  const run = () => whileBusy(byId("run"), byId("run-error"), async () => {
    const report = await call("/api/run", "POST", { source: editor.value });
    editor.showProblem(report.problem);
    showOutput(byId("output"), report);
    const fixed = !report.problem && report.shown.includes("5");
    byId("result").replaceChildren(...(fixed ? [make("p", { className: "verdict positive", textContent: "Fixed. Every mistake in this language is explained like that." })] : []));
  });
  byId("run").addEventListener("click", run);
  editor.onRun(run);
  editor.setValue(puzzle);
  editor.check();
}

// The editor used to be at this address, so old links to a saved program go on to it.
if (new URLSearchParams(location.search).has("program")) {
  location.replace(`editor.html${location.search}`);
} else {
  startPuzzle();
  showNext().catch(() => {}); // Without an answer the button still leads to the first lesson.
}
