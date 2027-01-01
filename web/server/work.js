/**
 * File: work.js
 * Purpose: Take all of somebody's work out as one value, and bring it in somewhere else without replacing anything.
 * Author: Colile
 */
import { Refusal } from "./problem.js";
import { goodSource, goodTitle } from "./programs.js";

const kind = "colile's_small_language work";
const mostTitle = 60;

const notWork = () => new Refusal(400, "This file was not made with \"Download my work\".");

/** A name with a number behind it, short enough to be allowed. Inputs: the name, the number. */
function numbered(name, n) {
  const end = ` (${n})`;
  const letters = [...name]; // whole letters, so an emoji is never cut in two
  while (letters.join("").length + end.length > mostTitle) letters.pop();
  return letters.join("").trimEnd() + end;
}

/** Inputs: the store, settings, the numbers of the lessons that exist, a clock. Output: { take(account), bring(account, work) }. */
export function makeWork(store, { mostLetters, mostPrograms }, lessonIds, now = Date.now) {
  const goodTime = (time) => {
    if (!Number.isSafeInteger(time) || time < 0) throw notWork();
    return Math.min(time, now());
  };

  /** Check everything before anything is saved. Output: the programs and the lessons this version knows. */
  function read(work) {
    if (work.kind !== kind || work.version !== 1 || !Array.isArray(work.programs) || !Array.isArray(work.lessons)) throw notWork();
    if (![...work.programs, ...work.lessons].every((one) => one !== null && typeof one === "object")) throw notWork();
    const programs = work.programs.map(({ name, source, changed }) => ({ name: goodTitle(name), source: goodSource(source, mostLetters), changed: goodTime(changed) }));
    const lessons = work.lessons.filter(({ lesson }) => lessonIds.includes(lesson))
      .map(({ lesson, source, finished }) => ({ lesson, source: goodSource(source, mostLetters), finished: goodTime(finished) }));
    return { programs, lessons };
  }

  return {
    take(account) {
      const programs = store.programs(account).map(({ id }) => store.program(account, id)).map(({ name, source, changed }) => ({ name, source, changed }));
      const lessons = store.lessons(account).map(({ lesson, source, finished }) => ({ lesson, source, finished }));
      return { kind, version: 1, programs, lessons };
    },

    /** Output: how many programs were added or already there, which got another name, and how many lessons were added. */
    bring(account, work) {
      const { programs, lessons } = read(work);
      const here = new Map(store.programs(account).map(({ id, name }) => [name, store.program(account, id).source]));
      const had = here.size;
      const added = [];
      const renamed = [];
      for (const program of programs) {
        let name = program.name;
        for (let n = 2; here.has(name) && here.get(name) !== program.source; n += 1) name = numbered(program.name, n);
        if (here.has(name)) continue; // The same program is already here, perhaps under a number from an earlier time.
        here.set(name, program.source);
        added.push({ ...program, name });
        if (name !== program.name) renamed.push({ from: program.name, to: name });
      }
      if (here.size > mostPrograms) throw new Refusal(409, `You have ${had} programs and this file adds ${added.length}. At most ${mostPrograms} fit. Delete some first. Nothing was loaded.`);
      const finished = new Set(store.lessons(account).map(({ lesson }) => lesson));
      const fresh = lessons.filter(({ lesson }) => !finished.has(lesson) && finished.add(lesson));
      store.addWork(account, added, fresh);
      return { added: added.length, same: programs.length - added.length, renamed, lessons: fresh.length };
    },
  };
}
