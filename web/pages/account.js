/**
 * File: account.js
 * Purpose: Log in, make an account, change its password and delete it.
 * Author: Colile
 */

/** Where to go after logging in: only pages of this site, never an address somebody put in a link. */
function nextPage() {
  const wanted = new URLSearchParams(location.search).get("next") ?? "";
  return /^[a-z]+\.html(\?[a-z]+=[A-Za-z0-9-]+)?$/.test(wanted) ? wanted : "lessons.html";
}

/** Send a form as JSON. Inputs: the form's id, the action on the server, what to do when it worked. */
function onSubmit(id, action, done) {
  const form = byId(id);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = form.querySelector("[role=alert]");
    const button = form.querySelector("button");
    button.disabled = true;
    clearChildren(message);
    try {
      await call(`/api/account/${action}`, "POST", Object.fromEntries(new FormData(form)));
      done(form, message);
    } catch (error) {
      showBanner(message, error.message);
    } finally {
      button.disabled = false;
    }
  });
}

const goOn = () => location.assign(nextPage());
onSubmit("login", "login", goOn);
onSubmit("register", "register", goOn);
onSubmit("password", "password", (form, message) => {
  form.querySelectorAll("[type=password]").forEach((field) => { field.value = ""; });
  showBanner(message, "Your password is changed.", "info");
});
byId("remove").addEventListener("submit", (event) => {
  if (!window.confirm("Delete your account and everything in it?")) { event.preventDefault(); event.stopImmediatePropagation(); }
});
onSubmit("remove", "remove", () => { forgetEverything(); location.assign("index.html"); });

person.then((name) => {
  byId("visitor").hidden = Boolean(name);
  byId("member").hidden = !name;
  byId("hello").textContent = `Account of ${name}`;
  byId("password").elements.name.value = name ?? "";
});
