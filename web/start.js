/**
 * File: start.js
 * Purpose: Start the web server.
 * Author: Colile
 */
import { existsSync } from "node:fs";
import { readConfig } from "./server/config.js";
import { makeServer } from "./server/server.js";

/** Read the settings, start listening and stop cleanly on Ctrl+C. */
function main() {
  const settings = readConfig();
  if (!existsSync(settings.program)) {
    console.error("The language has not been built yet. Run: npm run setup");
    process.exit(1);
  }
  const server = makeServer(settings);
  server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${settings.port} is in use. Close the other program, or set SMALL_PORT to another number.` : error.message);
    process.exit(1);
  });
  server.listen(settings.port, settings.host, () => console.log(`Address: http://${settings.host}:${server.address().port}`));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => { server.close(() => process.exit(0)); server.closeAllConnections(); });
  }
}

main();
