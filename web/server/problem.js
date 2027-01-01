/**
 * File: problem.js
 * Purpose: A refusal the reader should see, and the report of a program that had to be killed.
 * Author: Colile
 */
export class Refusal extends Error {
  /** Inputs: HTTP status, message in plain words. */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** What is said about a program that was killed, because it could not report anything itself. */
export const stoppedReport = {
  shown: [], cut: false, types: [], steps: null,
  problem: { line: 0, column: 0, reason: "The program ran for too long and was stopped.", fix: "Check that every function that calls itself has a case where it ends." },
};
