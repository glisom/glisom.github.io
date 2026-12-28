#!/usr/bin/env node
/*
 * The site's icons, drawn as pixel art and written to public/:
 *
 *   favicon.svg            the tab icon: the console, 16 by 16
 *   favicon-32.png         the same drawing at 32 pixels, for browsers that
 *                          do not take an SVG
 *   apple-touch-icon.png   the home-screen icon: the console with a cartridge
 *                          in it, 36 by 36, saved at 180 pixels
 *   icon-540.png           the same drawing at 540 pixels, for site.webmanifest
 *
 * public/favicon.ico is not one of them. It is the old site's icon, kept byte
 * for byte with the other old files, and no page links to it.
 *
 * Each drawing is rows of letters, one letter a pixel, like the sprites in
 * src/gba/art.ts. Change a drawing, then run `npm run icons:build`.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

/** One letter, one color. A dot is see-through. */
export const COLORS = {
  k: '#2a2362', // the shell's edge
  h: '#8d83e0', // the shell, lit
  b: '#5d52b5', // the shell
  d: '#3f3689', // the shell in shade, and the ink on the screen
  n: '#23262b', // the dark window round the screen
  m: '#565a66', // the name under the screen
  s: '#fbfbf6', // the screen
  c: '#cfcbe6', // the buttons
  w: '#ffffff', // the buttons, lit, and the sparkles
  C: '#a9a4cb', // the buttons in shade
  g: '#dfe1ea', // the cartridge
  t: '#44aec4', // its label
  T: '#27798d', // its label in shade
  y: '#ffc93c', // the page's yellow
  o: '#f2b01e', // a shadow on it
};

/**
 * The tab icon: the console alone, on nothing. A cartridge on top makes it
 * read as a camera at this size, so that is kept for the bigger drawing.
 */
export const TAB = [
  '................',
  '................',
  '................',
  '....kkkkkkkk....',
  '.kkkhhhhhhhhkkk.',
  'kbbbnnnnnnnnbbbk',
  'kbcbnssssssnbbbk',
  'kcccnssssssnbcbk',
  'kbcbnssssssncbbk',
  'kbbbnssssssnbbbk',
  'kdddnnnnnnnndddk',
  '.kkkddddddddkkk.',
  '....kkkkkkkk....',
  '................',
  '................',
  '................',
];

/** The console, big enough for a G on its screen. */
const CONSOLE = [
  '........kkkkkkkkkkkkkk........',
  '....kkkkhhhhhhhhhhhhhhkkkk....',
  '.kkkhhhhhhhhhhhhhhhhhhhhhhkkk.',
  'kbbbbbbbnnnnnnnnnnnnnnbbbbbbbk',
  'kbbbbbbbnssssssssssssnbbbbbbbk',
  'kbbbcbbbnssssddddssssnbbbbbbbk',
  'kbbbcbbbnsssddssddsssnbbbbwcbk',
  'kbcccccbnsssddsssssssnbbbbcCbk',
  'kbbbCbbbnsssddsdddsssnbwcbbbbk',
  'kbbbCbbbnsssddssddsssnbcCbbbbk',
  'kbbbbbbbnssssddddssssnbbbbbbbk',
  'kbbbbbbbnssssssssssssnbbbbbbbk',
  'kbbCCbbbnnnnnnnnnnnnnnbbbdddbk',
  'kbbbbbbbnnnnmmmmmmnnnnbbbbbbbk',
  'kddCCdddnnnnnnnnnnnnnndddkkkdk',
  '.kkkddddddddddddddddddddddkkk.',
  '....kkkkddddddddddddddkkkk....',
  '........kkkkkkkkkkkkkk........',
];

/** The top of a cartridge. The rest of it is inside the console. */
const CARTRIDGE = [
  '.kkkkkkkkkk.',
  'kggggggggggk',
  'kgttttttttgk',
  'kgtwwwtwwtgk',
  'kgttttttttgk',
  'kgTTTTTTTTgk',
];

const SPARKLE = ['.w.', 'www', '.w.'];

/** Draws a sprite onto a canvas, leaving the canvas where the sprite is see-through. */
function stamp(canvas, sprite, left, top) {
  sprite.forEach((line, y) => {
    [...line].forEach((letter, x) => {
      if (letter !== '.') canvas[top + y][left + x] = letter;
    });
  });
}

/** The home-screen icon: a solid square, because iOS paints see-through black. */
export const HOME = (() => {
  const canvas = Array.from({ length: 36 }, () => Array(36).fill('y'));
  stamp(canvas, ['oooooooooooooooooooooo'], 7, 30);
  stamp(canvas, CARTRIDGE, 12, 5);
  stamp(canvas, CONSOLE, 3, 11);
  stamp(canvas, SPARKLE, 5, 5);
  stamp(canvas, SPARKLE, 28, 6);
  stamp(canvas, ['w'], 9, 9);
  stamp(canvas, ['w'], 26, 3);
  return canvas.map((row) => row.join(''));
})();

function check(art) {
  const width = art[0].length;
  for (const line of art) {
    if (line.length !== width) throw new Error(`Uneven row: ${line}`);
    for (const letter of line) {
      if (letter !== '.' && !(letter in COLORS))
        throw new Error(`No color for the letter ${letter}`);
    }
  }
  return { width, height: art.length };
}

/** The drawing as an SVG: one path a color, one small rectangle a run of pixels. */
export function toSvg(art) {
  const { width, height } = check(art);
  const runs = new Map();
  art.forEach((line, y) => {
    for (let x = 0; x < width;) {
      const letter = line[x];
      let end = x + 1;
      while (end < width && line[end] === letter) end++;
      if (letter !== '.') {
        const step = `M${x} ${y}h${end - x}v1h${x - end}z`;
        runs.set(letter, (runs.get(letter) ?? '') + step);
      }
      x = end;
    }
  });
  const paths = [...runs]
    .map(([letter, d]) => `<path fill="${COLORS[letter]}" d="${d}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${paths}</svg>\n`;
}

/** The drawing as red, green, blue and alpha bytes, each pixel `scale` wide. */
export function toPixels(art, scale = 1) {
  const size = check(art);
  const width = size.width * scale;
  const height = size.height * scale;
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const letter = art[Math.floor(y / scale)][Math.floor(x / scale)];
      if (letter === '.') continue;
      const color = Number.parseInt(COLORS[letter].slice(1), 16);
      data.writeUInt32BE(((color << 8) | 0xff) >>> 0, (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function chunk(type, body) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'latin1');
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, sum]);
}

/** A PNG of those bytes. Without `alpha` it has no see-through channel at all. */
export function toPng({ width, height, data }, { alpha = true } = {}) {
  const channels = alpha ? 4 : 3;
  const row = width * channels + 1;
  const lines = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.copy(
        lines,
        y * row + 1 + x * channels,
        (y * width + x) * 4,
        (y * width + x) * 4 + channels,
      );
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8);
  header.writeUInt8(alpha ? 6 : 2, 9);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(lines, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Twice the drawing: the size a sharp screen shows a tab icon at. */
export const TAB_SCALE = 2;
/** 36 pixels, five times over, is the 180 an iPhone asks for. */
export const HOME_SCALE = 5;
/** Android wants one of at least 512. */
export const LARGE_SCALE = 15;

/** Every icon file, by the name it has in public/. */
export function buildIcons() {
  return {
    'favicon.svg': Buffer.from(toSvg(TAB)),
    'favicon-32.png': toPng(toPixels(TAB, TAB_SCALE)),
    'apple-touch-icon.png': toPng(toPixels(HOME, HOME_SCALE), {
      alpha: false,
    }),
    'icon-540.png': toPng(toPixels(HOME, LARGE_SCALE), { alpha: false }),
  };
}

async function main() {
  const out = new URL('../public/', import.meta.url);
  for (const [name, bytes] of Object.entries(buildIcons())) {
    await writeFile(new URL(name, out), bytes);
    console.log(`Wrote public/${name} (${bytes.length} bytes)`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
