/**
 * File: editor.js
 * Purpose: The code editor with line numbers and colours, which checks while you type.
 * Author: Colile
 */

const pauseBeforeCheck = 700; // milliseconds without typing

/** Build the parts of an editor. Inputs: the place, the id of the messages. Output: { lines, colours, code }. */
function buildEditor(place, messagesId) {
  const lines = make("pre", { className: "editor-lines" });
  // The coloured copy lies exactly behind the text area, whose own letters are transparent.
  const colours = make("pre", { className: "editor-colours" });
  for (const one of [lines, colours]) one.setAttribute("aria-hidden", "true");
  const code = make("textarea", { className: "editor-code", spellcheck: false, wrap: "off", autocomplete: "off", autocapitalize: "off" });
  code.setAttribute("aria-label", "Your program");
  code.setAttribute("aria-describedby", messagesId);
  code.addEventListener("scroll", () => { colours.style.transform = `translateX(${-code.scrollLeft}px)`; });
  place.className = "editor";
  place.append(lines, make("div", { className: "editor-text" }, colours, code));
  return { lines, colours, code };
}

/**
 * Put an editor in a page.
 * Inputs: the place, a place for messages, what to do after a change by the learner, the fewest lines to draw.
 * Output: { value, setValue(text), showProblem(problem), check(), goTo(line, column), focus(), onRun(action) }.
 */
function makeEditor(place, messages, onChange = () => {}, fewestLines = 8) {
  const { lines, colours, code } = buildEditor(place, messages.id);
  let latest = 0;
  let timer = null;

  /** Draw the line numbers and colours. Input: the mistake to mark, if any. */
  function draw(problem = null) {
    const count = Math.max(code.value.split("\n").length, fewestLines);
    const wrong = problem?.line > 0 ? problem : null;
    code.rows = count + 1;
    lines.replaceChildren(...Array.from({ length: count }, (_, i) => make("span", { textContent: i + 1, className: i + 1 === wrong?.line ? "wrong" : "" })));
    paint(colours, code.value, wrong && placeOf(code.value, wrong));
  }

  const editor = {
    get value() { return code.value; },
    setValue(text) { code.value = text; latest += 1; clearTimeout(timer); clearChildren(messages); code.removeAttribute("aria-invalid"); draw(); },
    /** Show a mistake, or that there is none. */
    showProblem(problem) {
      clearTimeout(timer);
      latest += 1;
      draw(problem);
      code.setAttribute("aria-invalid", String(Boolean(problem)));
      messages.replaceChildren(problem ? problemView(problem, code.value, editor) : make("p", { className: "hint", textContent: "No mistakes found." }));
      const picture = messages.querySelector("pre");
      // A line too long for the page scrolls, and the keyboard must be able to do that too.
      if (picture && picture.scrollWidth > picture.clientWidth) picture.tabIndex = 0;
    },
    /** Ask for the mistakes, and show them unless the text has changed in the meantime. */
    async check() {
      if (code.value.trim() === "") return clearChildren(messages);
      latest += 1;
      const mine = latest;
      try {
        const { problem } = await call("/api/check", "POST", { source: code.value });
        if (mine === latest) editor.showProblem(problem);
      } catch (error) {
        if (mine === latest) showBanner(messages, error.message);
      }
    },
    goTo(line, column) {
      const at = offsetOf(code.value, line, column);
      code.focus();
      code.setSelectionRange(at, at);
    },
    focus: () => code.focus(),
    onRun(action) {
      code.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); action(); }
      });
    },
  };

  code.addEventListener("input", () => {
    latest += 1; // An answer about the older text is no longer wanted.
    draw();
    onChange(code.value);
    clearTimeout(timer);
    timer = setTimeout(editor.check, pauseBeforeCheck);
  });
  draw();
  return editor;
}
