#!/usr/bin/env node
/*
 * Turns a painted picture into one the site can use:
 *
 *   label <picture> <cartridge>   a 16:9 cartridge label, saved as
 *                                 src/assets/carts/<cartridge>.webp
 *   cover <picture>               the instruction booklet's cover, saved as
 *                                 src/assets/booklet/cover.webp
 *   ink <picture> <name>          a post drawing, saved as
 *                                 src/assets/evidence/<name>.png
 *
 * Add --crop=left,top,width,height (in the picture's own pixels) to choose
 * the part to keep. Without it a label is cut to 16:9 round its middle and a
 * post drawing to 8:5 against its right edge, which is where these drawings
 * keep their subject and how wide the post header shows them.
 *
 * Every picture is re-encoded, so nothing the tool that made it wrote into
 * the file (an author, a prompt, a date) comes along.
 *
 * A post drawing is also reprinted in two colors: white paper and one ink.
 * By day the page multiplies the drawing into its own paper, and white is the
 * one color that leaves that paper as it is, so no box shows round the
 * drawing. At night the page turns the print round, and white turns to the
 * black that adds nothing to a dark page.
 */
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The paper and the ink of a post drawing. The paper has to stay white. */
export const PAPER = [255, 255, 255];
export const INK = [24, 72, 196];

/** Fainter than this share of full ink is the paper's grain, not drawing. */
const GRAIN = 0.08;

export const LABEL_SIZE = { width: 960, height: 540 };
export const DRAWING_SIZE = { width: 800, height: 500 };
const COVER_WIDTH = 720;

/**
 * Reprints red, green, blue pixels in the house paper and ink. The picture's
 * own paper and ink are read from its brightest and darkest parts, and each
 * pixel keeps how far it sits between the two.
 */
export function printInTwoColors(rgb) {
  const count = rgb.length / 3;
  const light = new Uint8Array(count);
  const seen = new Uint32Array(256);
  for (let i = 0; i < count; i += 1) {
    const at = i * 3;
    const value = Math.round(
      0.2126 * rgb[at] + 0.7152 * rgb[at + 1] + 0.0722 * rgb[at + 2],
    );
    light[i] = value;
    seen[value] += 1;
  }

  /** The lightness that this share of the pixels is no brighter than. */
  const lightnessAt = (share) => {
    let run = 0;
    for (let value = 0; value < 256; value += 1) {
      run += seen[value];
      if (run >= share * count) return value;
    }
    return 255;
  };
  const average = (from, to) => {
    const sum = [0, 0, 0];
    let found = 0;
    for (let i = 0; i < count; i += 1) {
      if (light[i] < from || light[i] > to) continue;
      for (let c = 0; c < 3; c += 1) sum[c] += rgb[i * 3 + c];
      found += 1;
    }
    return sum.map((value) => value / Math.max(found, 1));
  };

  // Bare paper is the bright bulk of the picture, short of any stray highlight.
  const paper = average(lightnessAt(0.8), lightnessAt(0.98));
  const ink = average(0, lightnessAt(0.01));
  const reach = paper.map((value, c) => value - ink[c]);
  const span = reach.reduce((sum, value) => sum + value * value, 0) || 1;

  const printed = Buffer.alloc(rgb.length);
  for (let i = 0; i < count; i += 1) {
    const at = i * 3;
    let depth = 0;
    for (let c = 0; c < 3; c += 1) depth += (paper[c] - rgb[at + c]) * reach[c];
    depth = Math.min(1, Math.max(0, (depth / span - GRAIN) / (1 - GRAIN)));
    // 256 steps of ink, so the file can carry a palette instead of full color.
    const step = Math.round(depth * 255) / 255;
    for (let c = 0; c < 3; c += 1) {
      printed[at + c] = Math.round(PAPER[c] + step * (INK[c] - PAPER[c]));
    }
  }
  return printed;
}

/** The part of the picture to keep: the one asked for, or one cut to `shape`. */
function region(meta, crop, shape, anchor) {
  if (crop) return crop;
  if (!shape) return undefined;
  const wide = meta.width / meta.height > shape;
  const width = wide ? Math.round(meta.height * shape) : meta.width;
  const height = wide ? meta.height : Math.round(meta.width / shape);
  const spare = meta.width - width;
  return {
    left: anchor === 'right' ? spare : Math.round(spare / 2),
    top: Math.round((meta.height - height) / 2),
    width,
    height,
  };
}

async function cut(picture, crop, shape, anchor) {
  const image = sharp(await readFile(picture));
  const part = region(await image.metadata(), crop, shape, anchor);
  return part ? image.extract(part) : image;
}

async function saveLabel(picture, cart, crop) {
  const carts = await readFile(resolve(root, 'src/data/carts.ts'), 'utf8');
  const ids = [...carts.matchAll(/^\s+id: '([a-z]+)',$/gm)].map(([, id]) => id);
  if (!ids.includes(cart)) {
    throw new Error(
      `"${cart}" is not a cartridge. Use one of: ${ids.join(', ')}.`,
    );
  }
  const target = resolve(root, `src/assets/carts/${cart}.webp`);
  const image = await cut(picture, crop, 16 / 9, 'middle');
  await image.resize(LABEL_SIZE).webp({ quality: 88 }).toFile(target);
  return target;
}

async function saveCover(picture, crop) {
  const target = resolve(root, 'src/assets/booklet/cover.webp');
  await mkdir(dirname(target), { recursive: true });
  const image = await cut(picture, crop);
  await image
    .resize({ width: COVER_WIDTH })
    .webp({ quality: 88 })
    .toFile(target);
  return target;
}

async function saveDrawing(picture, name, crop) {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(
      'Name the drawing in lowercase letters, digits and dashes.',
    );
  }
  const target = resolve(root, `src/assets/evidence/${name}.png`);
  const image = await cut(
    picture,
    crop,
    DRAWING_SIZE.width / DRAWING_SIZE.height,
    'right',
  );
  const { data, info } = await image
    .resize(DRAWING_SIZE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  await sharp(printInTwoColors(data), {
    raw: { width: info.width, height: info.height, channels: 3 },
  })
    .png({ palette: true, colours: 256, compressionLevel: 9 })
    .toFile(target);
  return target;
}

function parse(argv) {
  const words = argv.filter((word) => !word.startsWith('--'));
  const flag = argv.find((word) => word.startsWith('--crop='));
  let crop;
  if (flag) {
    const [left, top, width, height] = flag.slice(7).split(',').map(Number);
    if (![left, top, width, height].every(Number.isInteger)) {
      throw new Error(
        '--crop takes four whole numbers: left,top,width,height.',
      );
    }
    crop = { left, top, width, height };
  }
  return { words, crop };
}

async function main() {
  const { words, crop } = parse(process.argv.slice(2));
  const [kind, picture, name] = words;
  const saved =
    kind === 'label' && picture && name
      ? await saveLabel(picture, name, crop)
      : kind === 'cover' && picture
        ? await saveCover(picture, crop)
        : kind === 'ink' && picture && name
          ? await saveDrawing(picture, name, crop)
          : undefined;
  if (!saved) {
    throw new Error(
      'Use: label <picture> <cartridge>, cover <picture>, or ink <picture> <name>.',
    );
  }
  console.log(`Saved ${saved.slice(root.length + 1)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
