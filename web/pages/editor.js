/**
 * File: editor.js
 * Purpose: The code editor with line numbers, checking while typing, and the ways to show what a program did.
 * Author: Colile
 */

const pauseBeforeCheck = 700; // milliseconds without typing

/**
 * Put an editor in a page.
 * Inputs: the place, a place for messages, what to do after a change by the learner.
 * Output: { value, setValue(text), showProblem(problem), goTo(line, column), focus() }.
 */
function makeEditor(place, messages, onChange = () => {}) {
  const lines = make("pre", { className: "editor-lines" });
  lines.setAttribute("aria-hidden", "true");
  const code = make("textarea", { className: "editor-code", spellcheck: false, wrap: "off", autocomplete: "off", autocapitalize: "off" });
  code.setAttribute("aria-label", "Your program");
  code.setAttribute("aria-describedby", messages.id);
  place.className = "editor";
  place.append(lines, code);
  let latest = 0;
  let timer = null;

  function drawLines(wrongLine = 0) {
    const count = Math.max(code.value.split("\n").length, 8);
    code.rows = count + 1;
    lines.replaceChildren(...Array.from({ length: count }, (_, i) => make("span", { textContent: i + 1, className: i + 1 === wrongLine ? "wrong" : "" })));
  }

  const editor = {
    get value() { return code.value; },
    setValue(text) { code.value = text; latest += 1; clearTimeout(timer); clearChildren(messages); drawLines(); },
    /** Show a mistake, or that there is none. */
    showProblem(problem) {
      clearTimeout(timer);
      latest += 1;
      drawLines(problem?.line);
      code.setAttribute("aria-invalid", String(Boolean(problem)));
      messages.replaceChildren(problem ? problemView(problem, code.value, editor) : make("p", { className: "hint", textContent: "No mistakes found." }));
    },
    goTo(line, column) {
      const before = code.value.split("\n").slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0);
      // The language counts whole letters; the browser counts some, such as emoji, as two.
      const inLine = [...code.value.split("\n")[line - 1]].slice(0, column - 1).join("").length;
      code.focus();
      code.setSelectionRange(before + inLine, before + inLine);
    },
    focus: () => code.focus(),
    onRun(action) {
      code.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); action(); }
      });
    },
  };

  async function check() {
    if (code.value.trim() === "") return clearChildren(messages);
    latest += 1;
    const mine = latest;
    try {
      const { problem } = await call("/api/check", "POST", { source: code.value });
      if (mine === latest) editor.showProblem(problem);
    } catch (error) {
      if (mine === latest) showBanner(messages, error.message);
    }
  }

  code.addEventListener("input", () => {
    latest += 1; // An answer about the older text is no longer wanted.
    drawLines();
    onChange(code.value);
    clearTimeout(timer);
    timer = setTimeout(check, pauseBeforeCheck);
  });
  drawLines();
  return editor;
}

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

/** Show what a program showed. Inputs: the place, the report from the server. */
function showOutput(place, { shown, cut, steps, problem }) {
  clearChildren(place);
  if (shown.length > 0) place.append(make("div", { className: "log-view", textContent: shown.join("\n") }));
  else if (!problem) place.append(make("p", { className: "hint", textContent: "The program ran and showed nothing. A line that starts with show makes it show a value." }));
  if (cut) place.append(make("p", { className: "hint", textContent: "The output was long, so only its first part is here." }));
  if (problem) place.append(make("p", { className: "hint", textContent: shown.length > 0 ? "The program stopped here because of the mistake described above." : "Nothing to show. The mistake is described above." }));
  else place.append(make("p", { className: "hint", textContent: `Finished in ${steps.toLocaleString("en")} steps.` }));
}

/** Keep a button from being pressed twice. Inputs: button, place for an error, the work. */
async function whileBusy(button, errors, work) {
  if (button.disabled) return;
  button.disabled = true;
  clearChildren(errors);
  try {
    await work();
  } catch (error) {
    showBanner(errors, error.message);
  } finally {
    button.disabled = false;
  }
}
