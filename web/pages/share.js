/**
 * File: share.js
 * Purpose: Put a whole program in a link, and read it back. Browsers do not send the part after # to a server.
 * Author: Colile
 */

const mostSharedBytes = 200_000; // A small link can hold a huge text, so unpacking stops here.
const longLink = 2000; // letters; some chat apps cut links that are longer

/** Pack a program. Input: the program. Output: letters, digits, - and _. */
async function pack(source) {
  const packed = new Blob([source]).stream().pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  const letters = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(letters).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Unpack a program. The packing holds a checksum, so a link that was cut or changed is noticed. */
async function unpack(packed) {
  try {
    const letters = atob(packed.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(letters, (letter) => letter.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const pieces = [];
    let size = 0;
    for (let { done, value } = await reader.read(); !done; { done, value } = await reader.read()) {
      size += value.length;
      if (size > mostSharedBytes) { reader.cancel(); throw new Error("too large"); }
      pieces.push(value);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(await new Blob(pieces).arrayBuffer());
  } catch {
    throw new Error("This link is damaged or not complete. Ask for it again, or ask for the program as a file.");
  }
}

/** The program in the address of this page, still packed, or null. */
const packedHere = () => /^#program=(.+)$/.exec(location.hash)?.[1] ?? null;

/** Make a link to the editor with a program in it. */
async function linkTo(source) {
  const link = new URL("editor.html", location.href);
  link.hash = `program=${await pack(source)}`;
  return link.href;
}
