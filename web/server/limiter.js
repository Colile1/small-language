/**
 * File: limiter.js
 * Purpose: Slow down whoever asks too often, such as a program that guesses passwords.
 * Author: Colile
 */
import { Refusal } from "./problem.js";

/**
 * Allow a number of tries per key in a period. Inputs: tries, period in milliseconds, message, clock.
 * Output: { use(key), forget(key) }. use throws when the tries are used up.
 */
export function makeLimiter(tries, period, message, now = Date.now) {
  const used = new Map();

  function tidy() {
    for (const [key, entry] of used) if (entry.ends <= now()) used.delete(key);
  }

  return {
    use(key) {
      if (used.size > 10_000) tidy();
      const entry = used.get(key);
      if (!entry || entry.ends <= now()) used.set(key, { count: 1, ends: now() + period });
      else if (entry.count >= tries) throw new Refusal(429, message);
      else entry.count += 1;
    },
    forget: (key) => used.delete(key),
  };
}
