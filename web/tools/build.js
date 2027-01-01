/**
 * File: build.js
 * Purpose: Build the Haskell program and put it where the web server looks for it.
 * Author: Colile
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { program, root } from "../server/config.js";

/** Build, then copy. A failed build stops here with cabal's own message. */
function main() {
  try {
    execFileSync("cabal", ["build", "exe:small"], { cwd: root, stdio: "inherit" });
    const built = execFileSync("cabal", ["list-bin", "exe:small"], { cwd: root, encoding: "utf8" }).trim();
    mkdirSync(dirname(program), { recursive: true });
    copyFileSync(built, program);
  } catch (error) {
    const reasons = { ENOENT: "cabal was not found. Install GHC and cabal with GHCup first.", EBUSY: "The server is using the old version. Stop it first.", EPERM: "The server is using the old version. Stop it first." };
    console.error(reasons[error.code] ?? "The build did not work. The reason is above.");
    process.exit(1);
  }
  console.log(`Built: ${program}`);
}

main();
