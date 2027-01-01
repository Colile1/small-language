/**
 * File: colours.js
 * Purpose: Colour the words of a program and underline the place of a mistake.
 * Author: Colile
 */

// The same words as in src/Small/Lexer.hs. web/test/server.test.js compares the two lists.
const keywords = new Set(["type", "show", "fn", "if", "then", "else", "let", "in", "case", "of", "and", "or"]);
const wordPattern = /--[^\n]*|"(?:\\[^\n]|[^"\\\n])*"?|\p{L}[\p{L}\p{N}_]*|\d+(?:\.\d+)?|\s+|./gu;

/** Say how a word is shown. Input: the word. Output: a class name, or "" for an ordinary word. */
function kindOf(word) {
  if (word.startsWith("--")) return "remark";
  if (word.startsWith("\"")) return "quoted";
  return keywords.has(word) ? "keyword" : "";
}

/** Where a line and column are in the text. The language counts whole letters; the browser counts some, such as emoji, as two. */
function offsetOf(source, line, column) {
  const lines = source.split("\n");
  const before = lines.slice(0, line - 1).reduce((sum, one) => sum + one.length + 1, 0);
  return before + [...(lines[line - 1] ?? "")].slice(0, column - 1).join("").length;
}

/** The part of the text a mistake is about: the word at that place, or nothing at the end of a line. Output: { from, to }. */
function placeOf(source, { line, column }) {
  const from = offsetOf(source, line, column);
  const word = source.slice(from).match(wordPattern)?.[0] ?? "";
  return { from, to: from + (/^\s/.test(word) ? 0 : word.length) };
}

/**
 * Draw the coloured copy of a program.
 * Inputs: the element to fill, the program, and the place of a mistake ({ from, to }) or null.
 */
function paint(place, source, mistake) {
  const parts = [];
  const add = (text, kind, wrong) => {
    if (!text) return;
    const name = [kind, wrong ? "wrong" : ""].filter(Boolean).join(" ");
    // Ordinary words stay together in one piece: browsers round the width of every piece, and that adds up.
    if (name) parts.push(make("span", { className: name, textContent: text }));
    else if (typeof parts.at(-1) === "string") parts.push(parts.pop() + text);
    else parts.push(text);
  };
  const { from, to } = mistake ?? { from: -1, to: -1 };
  let at = 0;
  for (const [word] of source.matchAll(wordPattern)) {
    const end = at + word.length;
    const inside = (n) => Math.min(Math.max(n, at), end) - at;
    // At the end of a line there is no word to underline, so a space is drawn there.
    if (from === to && from >= at && from < end) {
      add(word.slice(0, from - at), kindOf(word), false);
      add(" ", "", true);
      add(word.slice(from - at), kindOf(word), false);
    } else {
      add(word.slice(0, inside(from)), kindOf(word), false);
      add(word.slice(inside(from), inside(to)), kindOf(word), true);
      add(word.slice(inside(to)), kindOf(word), false);
    }
    at = end;
  }
  if (from === to && from === source.length) add(" ", "", true);
  place.replaceChildren(...parts);
}
