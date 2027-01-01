/**
 * File: icons.js
 * Purpose: Draw the icon of the site in every size:  node web/tools/icons.js
 * Author: Colile
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { root } from "../server/config.js";

const blue = [0x1a, 0x73, 0xe8];
const white = [0xff, 0xff, 0xff];
/** Three lines of a program, the second one indented: [left, top, width, height] on a square of 64. */
const bars = [[16, 18, 24, 6], [24, 29, 24, 6], [16, 40, 16, 6]];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#1a73e8" d="M0 0h64v64H0z"/><path fill="#fff" d="${bars.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join("")}"/></svg>\n`;

/** One part of a PNG file: length, name, content, checksum. */
function chunk(name, content) {
  const body = Buffer.concat([Buffer.from(name, "latin1"), content]);
  const size = Buffer.alloc(4);
  const sum = Buffer.alloc(4);
  size.writeUInt32BE(content.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
}

/** Draw the icon. Input: its width in dots. Output: a PNG file. */
function png(size) {
  const isWhite = (x, y) => bars.some(([left, top, w, h]) => x >= left && x < left + w && y >= top && y < top + h);
  const rows = Array.from({ length: size }, (_, row) => {
    const dots = Array.from({ length: size }, (_, column) => (isWhite(((column + 0.5) * 64) / size, ((row + 0.5) * 64) / size) ? white : blue));
    return Buffer.from([0, ...dots.flat()]); // 0: this row is written as it is
  });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8); // 8 bits for each of red, green and blue
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const pages = join(root, "web", "pages");
writeFileSync(join(pages, "icon.svg"), svg);
for (const size of [180, 192, 512]) writeFileSync(join(pages, `icon-${size}.png`), png(size));
console.log("Icons: 4");
