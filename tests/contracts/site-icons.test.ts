import { readdir, readFile } from 'node:fs/promises';
import { load } from 'cheerio';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  buildIcons,
  COLORS,
  HOME,
  HOME_SCALE,
  TAB,
  TAB_SCALE,
  toPixels,
  toSvg,
} from '../../scripts/build-icons.mjs';

const publicDir = new URL('../../public/', import.meta.url);
const dist = new URL('../../dist/', import.meta.url);
const FILES = ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'];

/** A PNG's pixels as red, green, blue and alpha bytes. */
async function decode(png: Buffer) {
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
}

describe('the icon drawings', () => {
  it('are square, with a color for every letter', () => {
    for (const [art, size] of [
      [TAB, 16],
      [HOME, 36],
    ] as const) {
      expect(art).toHaveLength(size);
      for (const line of art) {
        expect(line).toHaveLength(size);
        expect([...line].filter((letter) => !(letter in COLORS))).toEqual(
          [...line].filter((letter) => letter === '.'),
        );
      }
    }
  });

  it('leave the tab icon see-through round the console, and the home-screen icon solid', () => {
    expect(TAB[0]).toBe('.'.repeat(16));
    // iOS paints a see-through pixel black.
    expect(HOME.join('')).not.toContain('.');
  });
});

describe('the icon files', () => {
  it('are named the way the pages link to them', () => {
    expect(Object.keys(buildIcons())).toEqual(FILES);
  });

  it('match the drawings, so a changed drawing means running icons:build', async () => {
    expect(await readFile(new URL('favicon.svg', publicDir), 'utf8')).toBe(
      toSvg(TAB),
    );

    const tab = await readFile(new URL('favicon-32.png', publicDir));
    expect(await decode(tab)).toEqual(toPixels(TAB, TAB_SCALE));
    expect((await decode(tab)).width).toBe(32);

    const home = await readFile(new URL('apple-touch-icon.png', publicDir));
    expect(await decode(home)).toEqual(toPixels(HOME, HOME_SCALE));
    expect((await sharp(home).metadata()).hasAlpha).toBe(false);
    expect((await decode(home)).width).toBe(180);
  });
});

describe('built pages', () => {
  it('link all three icons, and the site ships them as drawn', async () => {
    const pages = (await readdir(dist, { recursive: true })).filter(
      // Math Run's pages are its own, with its own icon.
      (path) => path.endsWith('.html') && !path.startsWith('math-run/'),
    );
    expect(pages.length).toBeGreaterThan(30);

    for (const path of pages) {
      const $ = load(await readFile(new URL(path, dist), 'utf8'));
      expect(
        $('link[rel~="icon"], link[rel="apple-touch-icon"]')
          .toArray()
          .map(({ attribs }) => attribs),
        path,
      ).toEqual([
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        {
          rel: 'icon',
          href: '/favicon-32.png',
          type: 'image/png',
          sizes: '32x32',
        },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ]);
    }

    for (const name of FILES) {
      expect(await readFile(new URL(name, dist)), name).toEqual(
        await readFile(new URL(name, publicDir)),
      );
    }

    // The old site's icon stays where it was, untouched, and out of every page.
    expect(await readFile(new URL('favicon.ico', dist))).toEqual(
      await readFile(new URL('favicon.ico', publicDir)),
    );
  });
});
