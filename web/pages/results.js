/**
 * File: results.js
 * Purpose: Show what a program did: its mistake, and the values it showed.
 * Author: Colile
 */

/** Show a mistake with its line and an arrow. Inputs: problem, program text, the editor it is in. Output: an element. */
function problemView({ line, column, reason, fix }, source, editor) {
  const view = make("div", { className: "problem" });
  const text = source.split("\n")[line - 1];
  if (line > 0 && text !== undefined) {
    const go = make("button", { type: "button", className: "btn-link", textContent: `Go to line ${line}` });
    go.addEventListener("click", () => editor.goTo(line, column));
    view.append(make("p", { className: "problem-where", textContent: `Mistake in line ${line}` }), make("pre", { textContent: `${text}\n${" ".repeat(column - 1)}^` }));
    view.append(make("p", { textContent: reason }), make("p", { textContent: fix }), go);
  } else {
    view.append(make("p", { className: "problem-where", textContent: "Stopped" }), make("p", { textContent: reason }), make("p", { textContent: fix }));
  }
  return view;
}

/** Show what a program showed. Inputs: the place, the report about the run. */
function showOutput(place, { shown, cut, steps, problem }) {
  clearChildren(place);
  const say = (text) => place.append(make("p", { className: "hint", textContent: text }));
  if (shown.length > 0) {
    const values = make("div", { className: "log-view", textContent: shown.join("\n"), tabIndex: 0 });
    values.setAttribute("role", "group");
    values.setAttribute("aria-label", "What the program shows");
    place.append(values);
  } else if (!problem) {
    say("The program ran and showed nothing. A line that starts with show makes it show a value.");
  }
  if (cut) say("The output was long, so only its first part is here.");
  if (!problem) say(`Finished in ${steps.toLocaleString("en")} steps.`);
  else say(shown.length > 0 ? "The program stopped here because of the mistake described above." : "Nothing to show. The mistake is described above.");
}
