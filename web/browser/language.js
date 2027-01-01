/**
 * File: language.js
 * Purpose: Check and run programs in this browser, one at a time. The same actions as web/server/language.js.
 * Author: Colile
 */
import { Refusal, stoppedReport } from "../server/problem.js";

/**
 * Make a runner. Inputs: milliseconds a program may take, a function that starts a worker.
 * Output: { check(source), run(source) }.
 */
export function makeLanguage(killAfter, startWorker) {
  let worker = null;
  let last = Promise.resolve();

  /** Wait for one message. Inputs: milliseconds, or nothing to wait as long as it takes. Output: the message, or null when it took too long. */
  function message(time) {
    return new Promise((resolve, reject) => {
      const timer = time && setTimeout(() => finish(resolve, null), time);
      const finish = (end, result) => { clearTimeout(timer); worker.onmessage = worker.onerror = null; end(result); };
      worker.onmessage = ({ data }) => finish(resolve, data);
      worker.onerror = () => finish(reject, new Error("The worker did not start."));
    });
  }

  function stop() {
    worker?.terminate();
    worker = null;
  }

  /** Start the worker when there is none. Fetching the language does not count as time of a program. */
  async function prepare() {
    if (worker) return;
    worker = startWorker();
    const failed = await message().then((data) => data.failed, (error) => error.message);
    if (failed) { stop(); throw new Refusal(503, "The language could not be loaded. Check your connection and try again."); }
  }

  async function report(command, source) {
    await prepare();
    const answer = message(killAfter);
    worker.postMessage({ command, source });
    const data = await answer;
    if (data?.report) return data.report;
    stop(); // After a fault or a stop, the next program gets a fresh worker.
    if (data) console.error(data.broken);
    return stoppedReport;
  }

  const inTurn = (command) => (source) => {
    const result = last.then(() => report(command, source));
    last = result.catch(() => {});
    return result;
  };
  return { check: inTurn("check"), run: inTurn("run") };
}
