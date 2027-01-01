/**
 * File: update.js
 * Purpose: Keep the site for use without internet, and tell the reader when there is a new version.
 * Author: Colile
 */

const pauseBetweenLooks = 60 * 60_000; // milliseconds

/** Show that a new version is ready. Input: the service worker that holds it. */
function offer(worker) {
  if (byId("new-version")) return;
  const text = make("span", { textContent: "A new version of this site is ready." });
  const use = make("button", { type: "button", className: "btn-link", textContent: "Use it now" });
  let chosen = false;
  const change = () => { if (chosen && worker.state === "activated") location.reload(); };
  use.addEventListener("click", () => { chosen = true; worker.postMessage("use"); change(); });
  const notice = make("div", { className: "banner banner-info notice", id: "new-version" }, text, use);
  notice.setAttribute("role", "status");
  document.querySelector(".shell").before(notice);
  navigator.serviceWorker.addEventListener("message", ({ data }) => {
    if (data !== "other tabs") return;
    chosen = false;
    text.textContent = "A new version of this site is ready. Close the other tabs of this site first, then press the button.";
  });
  // A page that is still open from the very first visit does not hold the new version back, so that one can become
  // active by itself. The page still changes only when the reader has chosen it.
  worker.addEventListener("statechange", change);
}

/** Start keeping the site, and look for a new version now and then. */
async function keep() {
  const registration = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
  // Without an active version this is the first visit, and there is nothing old to replace.
  const look = (worker) => { if (worker?.state === "installed" && registration.active) offer(worker); };
  look(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    worker.addEventListener("statechange", () => look(worker));
  });
  let last = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || Date.now() - last < pauseBetweenLooks) return;
    last = Date.now();
    registration.update().catch(() => {}); // Without internet there is nothing new.
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => keep().catch((error) => console.warn(`This site will not work without internet: ${error.message}`)));
}
