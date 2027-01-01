/**
 * File: wasi.js
 * Purpose: Run a WebAssembly command that reads one text and writes another. It gets a clock and random numbers, and no files or network.
 * Author: Colile
 *
 * WASI is the agreement about what such a command may ask for. The numbers below come from its first version
 * ("wasi_snapshot_preview1"). Anything not listed here is answered with "not possible".
 */

const fine = 0;
const badFile = 8;
const notPossible = 52;
const notASeekableFile = 70;
const stream = 6; // the kind of file that is neither a disk file nor a keyboard

/** Thrown to leave the command when it says it is finished. */
class Finished extends Error {
  constructor(code) { super(`Ended with code ${code}.`); this.code = code; }
}

/**
 * Run a command once. Inputs: the compiled module, its arguments, the text it reads.
 * Output: { output, errors, code }.
 */
export async function runCommand(module, args, input) {
  const words = ["small", ...args].map((word) => new TextEncoder().encode(`${word}\0`));
  const written = { 1: [], 2: [] };
  let unread = new TextEncoder().encode(input);
  let memory;
  const view = () => new DataView(memory.buffer);

  /** The pieces of memory a read or write is about. */
  const pieces = (list, count) => Array.from({ length: count }, (_, i) => new Uint8Array(memory.buffer, view().getUint32(list + i * 8, true), view().getUint32(list + i * 8 + 4, true)));

  const known = {
    args_sizes_get(count, size) {
      view().setUint32(count, words.length, true);
      view().setUint32(size, words.reduce((sum, word) => sum + word.length, 0), true);
      return fine;
    },
    args_get(list, place) {
      words.forEach((word, i) => {
        view().setUint32(list + i * 4, place, true);
        new Uint8Array(memory.buffer, place, word.length).set(word);
        place += word.length;
      });
      return fine;
    },
    environ_sizes_get(count, size) { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return fine; },
    environ_get: () => fine,
    clock_res_get(_, place) { view().setBigUint64(place, 1_000_000n, true); return fine; },
    clock_time_get(clock, _, place) {
      const now = clock === 0 ? Date.now() : performance.now();
      view().setBigUint64(place, BigInt(Math.round(now * 1e6)), true);
      return fine;
    },
    random_get(place, size) { crypto.getRandomValues(new Uint8Array(memory.buffer, place, size)); return fine; },
    fd_read(file, list, count, total) {
      if (file !== 0) return badFile;
      let done = 0;
      for (const piece of pieces(list, count)) {
        const part = unread.subarray(0, piece.length);
        piece.set(part);
        unread = unread.subarray(part.length);
        done += part.length;
      }
      view().setUint32(total, done, true);
      return fine;
    },
    fd_write(file, list, count, total) {
      if (!written[file]) return badFile;
      const parts = pieces(list, count).map((piece) => piece.slice());
      written[file].push(...parts);
      view().setUint32(total, parts.reduce((sum, part) => sum + part.length, 0), true);
      return fine;
    },
    fd_fdstat_get(file, place) {
      if (file > 2) return badFile;
      new Uint8Array(memory.buffer, place, 24).fill(0);
      view().setUint8(place, stream);
      view().setBigUint64(place + 8, 0xffffffffn, true);
      return fine;
    },
    fd_filestat_get(file, place) {
      if (file > 2) return badFile;
      new Uint8Array(memory.buffer, place, 64).fill(0);
      view().setUint8(place + 16, stream);
      return fine;
    },
    fd_fdstat_set_flags: () => fine,
    fd_close: () => fine,
    fd_seek: () => notASeekableFile,
    fd_prestat_get: () => badFile, // There are no folders.
    /** Every wait ends at once. The command looks at the clock itself and waits again when it is too early. */
    poll_oneoff(asked, answers, count, total) {
      for (let i = 0; i < count; i += 1) {
        new Uint8Array(memory.buffer, answers + i * 32, 32).fill(0);
        view().setBigUint64(answers + i * 32, view().getBigUint64(asked + i * 48, true), true);
        view().setUint8(answers + i * 32 + 10, view().getUint8(asked + i * 48 + 8));
      }
      view().setUint32(total, count, true);
      return fine;
    },
    sched_yield: () => fine,
    proc_exit(code) { throw new Finished(code); },
  };

  const imports = {};
  for (const { module: group, name, kind } of WebAssembly.Module.imports(module)) {
    if (kind === "function") (imports[group] ??= {})[name] = known[name] ?? (() => notPossible);
  }
  const instance = await WebAssembly.instantiate(module, imports);
  memory = instance.exports.memory;
  let code = 0;
  try {
    instance.exports._start();
  } catch (error) {
    if (!(error instanceof Finished)) throw error;
    code = error.code;
  }
  const text = (parts) => new TextDecoder().decode(new Uint8Array(parts.flatMap((part) => [...part])));
  return { output: text(written[1]), errors: text(written[2]), code };
}
