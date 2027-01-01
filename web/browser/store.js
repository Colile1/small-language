/**
 * File: store.js
 * Purpose: Keep programs and finished lessons in this browser. The same actions as web/server/store.js, for one person.
 * Author: Colile
 */
import { Refusal } from "../server/problem.js";

const key = "small.saved";
const nothing = { next: 1, programs: [], lessons: [] };

/** Inputs: the browser's storage. Output: the actions. Everything is read again each time, because another tab may have changed it. */
export function makeStore(storage) {
  function read() {
    try {
      return { ...nothing, ...JSON.parse(storage.getItem(key)) };
    } catch {
      throw new Refusal(503, "This browser does not allow saving, or what it saved is damaged.");
    }
  }

  function write(saved) {
    try {
      storage.setItem(key, JSON.stringify(saved));
    } catch {
      throw new Refusal(507, "This browser has no room left. Delete a program first.");
    }
  }

  const facts = ({ id, name, changed }) => ({ id, name, changed });

  return {
    programs: () => read().programs.map(facts).sort((a, b) => b.changed - a.changed || b.id - a.id),
    countPrograms: () => ({ n: read().programs.length }),
    program: (_, id) => read().programs.find((one) => one.id === id),
    programByName: (_, name) => read().programs.find((one) => one.name === name),
    addProgram(_, name, source, changed) {
      const saved = read();
      const program = { id: saved.next, name, source, changed };
      write({ ...saved, next: saved.next + 1, programs: [...saved.programs, program] });
      return facts(program);
    },
    changeProgram(name, source, changed, _, id) {
      const saved = read();
      const program = { id, name, source, changed };
      write({ ...saved, programs: saved.programs.map((one) => (one.id === id ? program : one)) });
      return facts(program);
    },
    removeProgram(_, id) {
      const saved = read();
      const programs = saved.programs.filter((one) => one.id !== id);
      write({ ...saved, programs });
      return saved.programs.length - programs.length;
    },
    lessons: () => read().lessons,
    finishLesson(_, lesson, source, finished) {
      const saved = read();
      write({ ...saved, lessons: [...saved.lessons.filter((one) => one.lesson !== lesson), { lesson, source, finished }] });
    },
    /** Add many programs and finished lessons in one go, so all of them are kept or none. */
    addWork(_, programs, lessons) {
      const saved = read();
      const added = programs.map(({ name, source, changed }, i) => ({ id: saved.next + i, name, source, changed }));
      write({ next: saved.next + added.length, programs: [...saved.programs, ...added], lessons: [...saved.lessons, ...lessons] });
    },
  };
}
