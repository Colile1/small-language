/**
 * File: lessons.js
 * Purpose: The list of lessons and how far the learner is.
 * Author: Colile
 */

/** Say how far somebody is. Inputs: the lessons, whether there is an account. */
function showProgress(lessons, name) {
  const done = lessons.filter((lesson) => lesson.finished).length;
  const next = lessons.find((lesson) => !lesson.finished);
  const progress = byId("progress");
  if (!name) progress.replaceChildren(make("a", { href: "account.html?next=lessons.html", textContent: "Log in or make an account" }), " if you want finished lessons to be remembered. You can also do them without one.");
  else if (!next) progress.textContent = `You finished all ${lessons.length} lessons.`;
  else progress.replaceChildren(`You finished ${done} of ${lessons.length} lessons. Next: `, make("a", { href: `lesson.html?id=${next.id}`, textContent: next.title }), ".");
}

async function start() {
  const [lessons, name] = await Promise.all([call("/api/lessons"), person]);
  showProgress(lessons, name);
  const rows = lessons.map((lesson, i) => [
    String(i + 1),
    make("a", { href: `lesson.html?id=${lesson.id}`, textContent: lesson.title }),
    lesson.summary,
    ...(name ? [make("span", { className: lesson.finished ? "status-success" : "status-unknown", textContent: lesson.finished ? "Finished" : "Not yet" })] : []),
  ]);
  byId("list").replaceChildren(plainTable(["Number", "Lesson", "What you learn", ...(name ? ["Status"] : [])], rows));
}

start().catch((error) => { byId("progress").hidden = true; showBanner(byId("banner"), error.message); });
