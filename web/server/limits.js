/**
 * File: limits.js
 * Purpose: How much is allowed, on the server and in the browser version.
 * Author: Colile
 */
export const limits = {
  mostLetters: 20_000,      // in one program
  mostPrograms: 100,        // saved in one account
  atOnce: 4,                // programs running side by side; each may use 256 MB
  mostWaiting: 40,          // runs waiting for a turn before new ones are refused
  killAfter: 8_000,         // milliseconds; the program itself stops after 4 seconds
  loginDays: 30,
};
