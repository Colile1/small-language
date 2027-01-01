/**
 * File: programs.js
 * Purpose: The rules for programs saved in an account.
 * Author: Colile
 */
import { Refusal } from "./problem.js";

const gone = () => new Refusal(404, "This program is not in your account.");
const taken = () => new Refusal(409, "You already have a program with this name. Choose another name.");

/** Refuse a program that is not a text or is too long. Inputs: the program, most letters. Output: the program. */
export function goodSource(source, mostLetters) {
  if (typeof source !== "string") throw new Refusal(400, "There is no program in this request.");
  if (source.length > mostLetters) throw new Refusal(413, `A program has at most ${mostLetters} letters. This one has ${source.length}.`);
  return source.replaceAll("\r\n", "\n");
}

/** Refuse a name that is empty, too long or holds hidden signs. Output: the name without spaces around it. */
export function goodTitle(name) {
  const title = typeof name === "string" ? name.trim() : "";
  if (title.length < 1 || title.length > 60 || /[\u0000-\u001f\u007f]/.test(title)) throw new Refusal(400, "Give the program a name of 1 to 60 letters.");
  return title;
}

/** Inputs: the store, settings, a clock. Output: the actions on one account's programs. */
export function makePrograms(store, { mostLetters, mostPrograms }, now = Date.now) {
  const number = (id) => { if (!/^\d{1,15}$/.test(id)) throw gone(); return Number(id); };

  return {
    list: (account) => store.programs(account),
    open(account, id) {
      const program = store.program(account, number(id));
      if (!program) throw gone();
      return program;
    },
    add(account, { name, source }) {
      const title = goodTitle(name);
      const text = goodSource(source, mostLetters);
      if (store.programByName(account, title)) throw taken();
      if (store.countPrograms(account).n >= mostPrograms) throw new Refusal(409, `An account holds at most ${mostPrograms} programs. Delete one first.`);
      return store.addProgram(account, title, text, now());
    },
    /** Save over a program, unless another tab saved it after this one was opened (seen is the time it was opened with). */
    change(account, id, { name, source, seen }) {
      const title = goodTitle(name);
      const text = goodSource(source, mostLetters);
      const current = store.program(account, number(id));
      if (!current) throw gone();
      if (current.changed !== seen) throw new Refusal(409, "This program was changed in another window after you opened it. Save it under another name to keep both.");
      const same = store.programByName(account, title);
      if (same && same.id !== current.id) throw taken();
      return store.changeProgram(title, text, Math.max(now(), current.changed + 1), account, current.id);
    },
    remove(account, id) {
      if (!store.removeProgram(account, number(id))) throw gone();
    },
  };
}
