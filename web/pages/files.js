/**
 * File: files.js
 * Purpose: Give the reader a file, and read a file the reader chose.
 * Author: Colile
 */

/** Offer a text as a download. Inputs: file name, text, kind of file. */
function download(name, text, type = "text/plain") {
  const address = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = make("a", { href: address, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 60_000); // Some browsers start the download a little later.
}

/** Turn the name of a program into the name of a file. Windows refuses some signs. */
const fileName = (name) => `${name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/^\.+|[. ]+$/g, "") || "program"}.small`;

/** Read a file as text. Inputs: the file, the most bytes. Output: the text, or an error that says why not. */
async function readText(file, mostBytes) {
  if (file.size > mostBytes) throw new Error(`${file.name} is too large. At most ${(mostBytes / 1_000_000).toLocaleString("en")} MB is possible.`);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).replaceAll("\r\n", "\n");
  } catch {
    throw new Error(`${file.name} is not a text file.`);
  }
}

/** Let a button ask for a file. Inputs: button, file field, place for an error, what to do with the file. */
function onFile(button, field, errors, action) {
  button.addEventListener("click", () => field.click());
  field.addEventListener("change", () => {
    const [file] = field.files;
    if (!file) return;
    whileBusy(button, errors, () => action(file)).finally(() => { field.value = ""; });
  });
}
