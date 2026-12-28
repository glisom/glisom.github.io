import { access, readFile } from 'node:fs/promises';
import { load, type CheerioAPI } from 'cheerio';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  DRAWING_SIZE,
  INK,
  LABEL_SIZE,
  PAPER,
  printInTwoColors,
} from '../../scripts/prepare-art.mjs';
import { CARTS } from '../../src/data/carts';

const assets = new URL('../../src/assets/', import.meta.url);
const dist = new URL('../../dist/', import.meta.url);

/** The posts with a header drawing made for them, and what each one shows. */
const POST_DRAWINGS = [
  {
    output: '2026/02/01/healthql-sql-for-healthkit.html',
    drawing: 'healthql-stethoscope',
    alt: 'A fine blue engraving of a stethoscope coiled around a database cylinder',
  },
  {
    output: '2026/02/07/healthql-react-native.html',
    drawing: 'healthql-phone',
    alt: 'A fine blue engraving of two hands holding a phone that shows a heartbeat line inside two orbit rings',
  },
  {
    output: '2026/09/01/skill-thief.html',
    drawing: 'skill-thief-lightbulb',
    alt: 'A fine blue engraving of a gloved hand lifting a light bulb out of an open cardboard box',
  },
] as const;

async function built(output: string): Promise<CheerioAPI> {
  return load(await readFile(new URL(output, dist), 'utf8'));
}

/** Whether the build wrote the file a page's picture points at. */
async function isBuilt(src: string | undefined): Promise<boolean> {
  if (!src?.startsWith('/')) return false;
  try {
    await access(new URL(src.slice(1), dist));
    return true;
  } catch {
    return false;
  }
}

/** What a picture file says about itself beyond its pixels. */
async function carried(file: URL) {
  const { exif, xmp, iptc, comments } = await sharp(
    await readFile(file),
  ).metadata();
  return { exif, xmp, iptc, comments };
}

const NOTHING = {
  exif: undefined,
  xmp: undefined,
  iptc: undefined,
  comments: undefined,
};

describe('the two-color print', () => {
  // Cream paper with a little grain, a tenth of it deep blue ink, and one
  // pixel halfway between the two.
  const paper = [246, 242, 224];
  const ink = [20, 50, 153];
  const pixels = Array.from({ length: 1000 }, (_, index) =>
    index < 100 ? ink : paper.map((value) => value - (index % 3)),
  );
  const halfway = paper.map((value, c) => Math.round((value + ink[c]) / 2));
  const printed = [
    ...printInTwoColors(Buffer.from([...pixels.flat(), ...halfway])),
  ];
  const pixel = (index: number) => printed.slice(index * 3, index * 3 + 3);

  it('prints a picture’s own paper, grain and all, as the house paper', () => {
    for (const index of [100, 101, 102, 999]) {
      expect(pixel(index), `pixel ${index}`).toEqual(PAPER);
    }
  });

  it('prints its darkest ink as the house ink', () => {
    expect(pixel(0)).toEqual(INK);
    expect(pixel(99)).toEqual(INK);
  });

  it('keeps a half tone between the two', () => {
    pixel(1000).forEach((value, c) => {
      expect(value).toBeGreaterThan(INK[c]);
      expect(value).toBeLessThan(PAPER[c]);
    });
  });
});

describe('the painted art in the repository', () => {
  it('has one label for every cartridge, at the label size', async () => {
    for (const { id } of CARTS) {
      const file = new URL(`carts/${id}.webp`, assets);
      const { width, height } = await sharp(await readFile(file)).metadata();
      expect({ width, height }, id).toEqual(LABEL_SIZE);
    }
  });

  it('carries nothing but pixels', async () => {
    const files = [
      ...CARTS.map(({ id }) => `carts/${id}.webp`),
      'booklet/cover.webp',
      ...POST_DRAWINGS.map(({ drawing }) => `evidence/${drawing}.png`),
    ];
    for (const file of files) {
      expect(await carried(new URL(file, assets)), file).toEqual(NOTHING);
    }
  });

  it('prints every post drawing in the one paper and the one ink', async () => {
    for (const { drawing } of POST_DRAWINGS) {
      const { data, info } = await sharp(
        await readFile(new URL(`evidence/${drawing}.png`, assets)),
      )
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      expect({ width: info.width, height: info.height }, drawing).toEqual(
        DRAWING_SIZE,
      );

      const colors = new Set<number>();
      for (let at = 0; at < data.length; at += 3) {
        colors.add((data[at] << 16) | (data[at + 1] << 8) | data[at + 2]);
      }
      const strays = [...colors].filter((color) =>
        [color >> 16, (color >> 8) & 255, color & 255].some(
          (value, c) => value > PAPER[c] || value < INK[c],
        ),
      );
      expect(strays, drawing).toEqual([]);
      expect(colors.size, drawing).toBeLessThanOrEqual(256);

      // The subject sits on the right: the left edge is bare paper, which is
      // what lets the page drop the drawing's paper into its own.
      const corner = (x: number, y: number) => [
        ...data.subarray(
          (y * info.width + x) * 3,
          (y * info.width + x) * 3 + 3,
        ),
      ];
      expect(corner(0, 0), drawing).toEqual(PAPER);
      expect(corner(0, info.height - 1), drawing).toEqual(PAPER);
    }
  });
});

describe('the painted art on the built pages', () => {
  it('puts a picture on every cartridge label', async () => {
    const $ = await built('index.html');

    for (const { id } of CARTS) {
      const cart = $(`button[data-cart="${id}"]`);
      const picture = cart.find('img.cart-picture');
      expect(cart.hasClass('has-picture'), id).toBe(true);
      expect(picture, id).toHaveLength(1);
      expect(await isBuilt(picture.attr('src')), id).toBe(true);
    }
  });

  it('opens the booklet beside its cover, which only decorates', async () => {
    const $ = await built('index.html');
    const front = $('details[data-booklet] .booklet-pages > .booklet-front');
    const cover = front.find('.booklet-cover');
    const picture = cover.find('img');

    expect(front).toHaveLength(1);
    expect(front.find('h2').text()).toBe('Instruction booklet');
    // The heading beside it says what this is, so the cover says nothing.
    expect(cover.attr('aria-hidden')).toBe('true');
    expect(picture).toHaveLength(1);
    expect(picture.attr('alt')).toBe('');
    expect(picture.attr('data-decorative')).toBe('true');
    expect(picture.attr('loading')).toBe('lazy');
    expect(await isBuilt(picture.attr('src'))).toBe(true);
    expect(cover.find('.booklet-cover-name').text()).toMatch(
      /^Grant Boy\s+Advance$/,
    );
  });

  it('heads each of the three posts with its drawing', async () => {
    for (const { output, alt } of POST_DRAWINGS) {
      const $ = await built(output);
      const picture = $('figure.article-evidence img');

      expect(picture, output).toHaveLength(1);
      expect(picture.attr('alt'), output).toBe(alt);
      expect(await isBuilt(picture.attr('src')), output).toBe(true);
    }
  });
});
