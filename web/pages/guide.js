/**
 * File: guide.js
 * Purpose: Show docs/GUIDE.md as a page, so the guide is written in one place only.
 * Author: Colile
 */

/** Turn `code` inside a line into elements. Inputs: the line. Output: texts and elements. */
const inline = (line) => line.split(/(`[^`]+`)/).filter(Boolean).map((part) => (part.length > 2 && part.startsWith("`") ? make("code", { textContent: part.slice(1, -1) }) : part));

/** Build a table from its lines. A bar inside `code` is not a border. */
function tableOf(lines) {
  const cells = (line) => line.slice(1, -1).match(/(`[^`]*`|[^|`])+/g).map((cell) => cell.trim());
  const [head, , ...rows] = lines.map(cells);
  return make("table", { className: "data-table plain" },
    make("thead", {}, make("tr", {}, ...head.map((cell) => make("th", { scope: "col" }, ...inline(cell))))),
    make("tbody", {}, ...rows.map((row) => make("tr", {}, ...row.map((cell) => make("td", {}, ...inline(cell)))))));
}

/** The parts of Markdown the guide uses: headings, code, tables and paragraphs. Input: the text. Output: elements. */
function fromMarkdown(text) {
  return text.replaceAll("\r\n", "\n").split(/(```\n[\s\S]*?```)/).flatMap((part) => {
    if (part.startsWith("```")) return [make("pre", { className: "code", textContent: part.slice(4, -3).trimEnd() })];
    return part.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean).map((block) => {
      const heading = /^(#+) (.*)$/.exec(block);
      if (heading) return make(`h${heading[1].length}`, heading[1].length === 1 ? { className: "card-title" } : {}, ...inline(heading[2]));
      if (block.startsWith("|")) return make("div", { className: "table-scroll" }, tableOf(block.split("\n")));
      return make("p", {}, ...inline(block));
    });
  });
}

call("/api/guide")
  .then(({ text }) => byId("guide").replaceChildren(...fromMarkdown(text)))
  .catch((error) => showBanner(byId("banner"), error.message));
