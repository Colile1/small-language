/**
 * File: lessons.test.js
 * Purpose: Every lesson can be solved, is not solved already, and teaches with examples that work.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLesson } from "../lessons/checker.js";
import { lessons } from "../lessons/index.js";
import { program } from "../server/config.js";
import { limits } from "../server/limits.js";
import { guide, samples } from "../server/files.js";
import { makeLanguage } from "../server/language.js";
import { makeLearner, startServer } from "./helper.js";

const language = makeLanguage({ program, ...limits, mostWaiting: 1000 });

for (const lesson of lessons) {
  test(`lesson ${lesson.id}`, async () => {
    const answered = await checkLesson(language, lesson, lesson.answer);
    assert.ok(answered.passed, answered.message);
    assert.equal((await checkLesson(language, lesson, lesson.start)).passed, false, "the starting program must not pass");
    assert.equal((await checkLesson(language, lesson, "")).passed, false, "an empty program must not pass");
    for (const part of lesson.teach.filter((one) => one.code)) {
      const { problem, shown } = await language.run(part.code);
      assert.equal(problem, null, part.code);
      assert.equal(shown.length, part.code.split("\n").filter((line) => line.startsWith("show ")).length);
    }
  });
}

test("a wrong answer says what was tried and what came out", async () => {
  const functions = lessons.find((lesson) => lesson.id === "functions");
  const say = async (source) => (await checkLesson(language, functions, source)).message;
  assert.match(await say("toFahrenheit c = c + 32"), /Trying {2}toFahrenheit 100 {2}should give 212, but it gives 132/);
  assert.match(await say("x = 1"), /Trying {2}toFahrenheit 0 {2}did not work\. There is nothing called toFahrenheit/);
  assert.match(await say("toFahrenheit c = if c == 0 then 32 else 1 / 0"), /Trying {2}toFahrenheit 100 {2}did not work\. This divides by zero/);
  assert.match(await say("toFahrenheit c = "), /Fix it first/);
});

test("the samples and the programs in the guide work", async () => {
  for (const { name, source } of samples()) assert.equal((await language.run(source)).problem, null, name);
  const blocks = [...guide().matchAll(/```\n([\s\S]*?)```/g)].map((match) => match[1]);
  assert.ok(blocks.length >= 4);
  for (const block of blocks) assert.equal((await language.run(block.replaceAll("\r\n", "\n"))).problem, null, block);
});

test("finished lessons are remembered for an account", async (t) => {
  const learner = await makeLearner(await startServer(t), "Colile");
  const [first] = lessons;
  assert.equal((await learner.call("POST", `/api/lessons/${first.id}/check`, { source: first.start })).body.saved, false);
  assert.equal((await learner.call("GET", "/api/lessons")).body[0].finished, false);
  assert.equal((await learner.call("POST", `/api/lessons/${first.id}/check`, { source: first.answer })).body.saved, true);
  assert.deepEqual((await learner.call("GET", "/api/lessons")).body.slice(0, 2).map((one) => one.finished), [true, false]);
  assert.equal((await learner.call("GET", `/api/lessons/${first.id}`)).body.mine, first.answer);
  assert.equal((await learner.call("GET", "/api/lessons/nothing")).status, 404);
});
