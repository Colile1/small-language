/**
 * File: api.js
 * Purpose: Every address under /api: who may use it, and which part does the work. The browser version uses it too.
 * Author: Colile
 */
import { checkLesson } from "../lessons/checker.js";
import { findLesson, lessonList } from "../lessons/index.js";
import { loginCookie } from "./http.js";
import { makeLimiter } from "./limiter.js";
import { Refusal } from "./problem.js";
import { goodSource } from "./programs.js";
import { makeWork } from "./work.js";

const minute = 60_000;

/**
 * Inputs: { language, accounts, programs, store, settings, content }, where content gives the guide and the samples.
 * Output: a function from a request ({ method, path, body, login, address }) to { status, value, headers }.
 */
export function makeApi({ language, accounts, programs, store, settings, content }) {
  const runs = makeLimiter(240, minute, "That is a lot of programs in one minute. Wait a moment and try again.");
  const guesses = makeLimiter(10, 15 * minute, "Too many wrong passwords. Try again in 15 minutes.");
  const visitors = makeLimiter(200, 15 * minute, "Too many tries from this address. Try again in 15 minutes.");
  const newcomers = makeLimiter(40, 60 * minute, "Too many new accounts from this address. Try again in an hour.");

  const work = makeWork(store, settings, lessonList().map((lesson) => lesson.id));

  const value = (result, status = 200, headers = {}) => ({ status, value: result, headers });
  const loggedIn = (name, code, status = 200) => value({ name }, status, loginCookie(code, settings));
  const source = (body) => goodSource(body.source, settings.mostLetters);

  /** Try a password with a limit on wrong ones. Inputs: who is trying, the work. */
  async function guess(key, address, work) {
    visitors.use(address);
    guesses.use(key);
    const result = await work();
    guesses.forget(key);
    return result;
  }

  /** Purpose: check a lesson, and remember it when it is solved by somebody with an account. */
  async function lessonCheck({ id, body, person }) {
    const lesson = findLesson(id);
    const text = source(body);
    const result = await checkLesson(language, lesson, text);
    if (result.passed && person) store.finishLesson(person.id, lesson.id, text, Date.now());
    return value({ ...result, saved: Boolean(result.passed && person) });
  }

  // [method, address, needs an account, work]. ":id" stands for one part of the address.
  const routes = [
    ["GET", "/api/me", false, ({ person }) => value({ name: person?.name ?? null, accounts: settings.accounts })],
    ["GET", "/api/guide", false, () => value({ text: content.guide() })],
    ["GET", "/api/samples", false, () => value(content.samples())],
    ["POST", "/api/check", false, async ({ body }) => value(await language.check(source(body))), "run"],
    ["POST", "/api/run", false, async ({ body }) => value(await language.run(source(body))), "run"],

    ["GET", "/api/lessons", false, ({ person }) => {
      const finished = new Set(person ? store.lessons(person.id).map((row) => row.lesson) : []);
      return value(lessonList().map((lesson) => ({ ...lesson, finished: finished.has(lesson.id) })));
    }],
    ["GET", "/api/lessons/:id", false, ({ id, person }) => {
      const mine = person && store.lessons(person.id).find((row) => row.lesson === id);
      const { tests, ...lesson } = findLesson(id);
      return value({ ...lesson, mine: mine?.source ?? null });
    }],
    ["POST", "/api/lessons/:id/check", false, lessonCheck, "run"],

    ["POST", "/api/account/register", false, async ({ body, address }) => {
      newcomers.use(address);
      const { name, code } = await accounts.register(body.name, body.password);
      return loggedIn(name, code, 201);
    }],
    ["POST", "/api/account/login", false, async ({ body, address }) => {
      const { name, code } = await guess(`${address} ${String(body.name).slice(0, 30).toLowerCase()}`, address, () => accounts.enter(body.name, body.password));
      return loggedIn(name, code);
    }],
    ["POST", "/api/account/logout", false, ({ login }) => {
      if (login) accounts.leave(login);
      return value({}, 200, loginCookie(undefined, settings));
    }],
    ["POST", "/api/account/password", true, async ({ body, person, address }) =>
      loggedIn(person.name, await guess(`account ${person.id}`, address, () => accounts.changePassword(person.id, body.old, body.password)))],
    ["POST", "/api/account/remove", true, async ({ body, person, address }) => {
      await guess(`account ${person.id}`, address, () => accounts.remove(person.id, body.password));
      return value({}, 200, loginCookie(undefined, settings));
    }],

    ["GET", "/api/programs", true, ({ person }) => value(programs.list(person.id))],
    ["POST", "/api/programs", true, ({ body, person }) => value(programs.add(person.id, body), 201)],
    ["GET", "/api/programs/:id", true, ({ id, person }) => value(programs.open(person.id, id))],
    ["PUT", "/api/programs/:id", true, ({ id, body, person }) => value(programs.change(person.id, id, body))],
    ["DELETE", "/api/programs/:id", true, ({ id, person }) => { programs.remove(person.id, id); return value({}); }],

    ["GET", "/api/work", true, ({ person }) => value(work.take(person.id))],
    ["POST", "/api/work", true, ({ body, person }) => value(work.bring(person.id, body))],
  ].map(([method, address, needsAccount, work, kind]) => ({ method, needsAccount, work, kind, pattern: new RegExp(`^${address.replace(":id", "([A-Za-z0-9-]+)")}$`) }));

  return async function answer({ method, path, body, login, address }) {
    const here = routes.filter((route) => route.pattern.test(path));
    if (here.length === 0) throw new Refusal(404, "There is nothing at this address.");
    const route = here.find((one) => one.method === method);
    if (!route) throw new Refusal(405, "This address does not do that.");
    const person = accounts.who(login);
    if (route.needsAccount && !person) throw new Refusal(401, "Log in first.");
    if (route.kind === "run") runs.use(person ? `account ${person.id}` : address);
    return route.work({ id: route.pattern.exec(path)[1], body, login, address, person });
  };
}
