/**
 * File: language.js
 * Purpose: Check and run programs by starting the Haskell program, a few at a time.
 * Author: Colile
 */
import { spawn } from "node:child_process";
import { Refusal, stoppedReport } from "./problem.js";

const mostOutput = 32_000_000; // bytes; a report is already cut to less than this by the language

/**
 * Make a runner. Inputs: settings (program, atOnce, mostWaiting, killAfter).
 * Output: { check(source), run(source) }, each giving the report described in src/Small/Report.hs.
 */
export function makeLanguage({ program, atOnce, mostWaiting, killAfter }) {
  let running = 0;
  const waiting = [];

  /** Wait for a turn, or refuse when too many are waiting already. */
  async function turn() {
    if (running < atOnce) { running += 1; return; }
    if (waiting.length >= mostWaiting) throw new Refusal(503, "Many programs are running at the moment. Try again in a few seconds.");
    await new Promise((ready) => waiting.push(ready));
  }

  /** Give the turn to the next in line. */
  function done() {
    const next = waiting.shift();
    if (next) next(); else running -= 1;
  }

  async function report(command, source) {
    await turn();
    try {
      return await start(program, command, source, killAfter);
    } finally {
      done();
    }
  }

  return { check: (source) => report("check", source), run: (source) => report("run", source) };
}

/** Start the program once. Inputs: path, "run" or "check", program text, milliseconds allowed. Output: its report. */
function start(program, command, source, killAfter) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, ["report", command], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true, env: {} });
    const pieces = [];
    let size = 0;
    let stopped = false;
    const stop = () => { stopped = true; child.kill("SIGKILL"); };
    const timer = setTimeout(stop, killAfter);

    child.stdout.on("data", (piece) => {
      size += piece.length;
      if (size > mostOutput) stop(); else pieces.push(piece);
    });
    child.stderr.resume();
    child.stdin.on("error", () => {}); // It may end before it has read everything; "close" tells the rest.
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error.code === "ENOENT" ? new Refusal(500, "The language has not been built yet. Run: npm run setup") : error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (stopped) return resolve(stoppedReport);
      try {
        resolve(JSON.parse(Buffer.concat(pieces).toString("utf8")));
      } catch {
        reject(new Error(`The language ended with code ${code} and no report.`));
      }
    });
    child.stdin.end(source, "utf8");
  });
}
