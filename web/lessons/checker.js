/**
 * File: checker.js
 * Purpose: Decide whether a learner's program solves a lesson, and say plainly why not.
 * Author: Colile
 */

/**
 * Check a lesson. The program runs by itself first, so its own mistakes are explained as usual. Then it runs
 * again with extra lines that try it out.
 * Inputs: the language, the lesson, the learner's program. Output: { passed, message, report }.
 */
export async function checkLesson(language, lesson, source) {
  const report = await language.run(source);
  const result = (passed, message) => ({ passed, message, report });
  if (report.problem) return result(false, "The program has a mistake, described above. Fix it first.");

  const { shows, tries } = lesson.tests;
  if (shows) {
    const right = report.shown.length === shows.length && shows.every((value, i) => value === report.shown[i]);
    return right ? result(true, lesson.praise) : result(false, `The program should show ${inWords(shows)}. It shows ${report.shown.length ? inWords(report.shown) : "nothing yet"}.`);
  }

  const lines = source.split("\n").length;
  const tried = await language.run([source, ...tries.map(([expression]) => `show ${expression}`)].join("\n"));
  const answers = tried.shown.slice(report.shown.length);
  const wrong = tries.findIndex(([, wanted], i) => i < answers.length && answers[i] !== wanted);
  if (wrong >= 0) return result(false, `Trying  ${tries[wrong][0]}  should give ${tries[wrong][1]}, but it gives ${short(answers[wrong])}.`);
  if (tried.problem) {
    // A mistake in an added line is found by its place; one inside the learner's function belongs to the first try without an answer.
    const { line, reason } = tried.problem;
    const [expression] = tries[line > lines ? line - lines - 1 : answers.length] ?? tries[0];
    return result(false, `Trying  ${expression}  did not work. ${reason}`);
  }
  return result(true, lesson.praise);
}

const short = (value) => (value.length > 80 ? `${value.slice(0, 80)} ...` : value);
const inWords = (values) => values.slice(0, 5).map(short).join(", then ") + (values.length > 5 ? " and more" : "");
