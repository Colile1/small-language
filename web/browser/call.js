/**
 * File: call.js
 * Purpose: In the browser version, answer requests in the page instead of sending them to a server.
 * Author: Colile
 *
 * Loaded straight after common.js, whose apiCall it replaces.
 */
apiCall = (path, options) => import("./main.js").then(({ answer }) => answer(path, options));
