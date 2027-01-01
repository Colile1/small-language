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
  const cell = (...content) => make("td", {}, ...content);
  const rows = lessons.map((lesson, i) => make("tr", {},
    cell(String(i + 1)),
    cell(make("a", { href: `lesson.html?id=${lesson.id}`, textContent: lesson.title })),
    cell(lesson.summary),
    ...(name ? [cell(make("span", { className: lesson.finished ? "status-success" : "status-unknown", textContent: lesson.finished ? "Finished" : "Not yet" }))] : [])));
  const heads = ["Number", "Lesson", "What you learn", ...(name ? ["Status"] : [])].map((text) => make("th", { scope: "col", textContent: text }));
  byId("list").replaceChildren(make("table", { className: "data-table plain" }, make("thead", {}, make("tr", {}, ...heads)), make("tbody", {}, ...rows)));
}

start().catch((error) => { byId("progress").hidden = true; showBanner(byId("banner"), error.message); });
