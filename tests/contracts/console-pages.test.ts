import { access, readFile } from 'node:fs/promises';
import { load, type CheerioAPI } from 'cheerio';
import { describe, expect, it } from 'vitest';
import routeFixture from '../fixtures/public-routes.json';
import { CARTS } from '../../src/data/carts';
import reading from '../../src/data/reading.json';

const dist = new URL('../../dist/', import.meta.url);
const readingBooks = reading.books;

const CONSOLE_PAGES = [
  {
    path: '/',
    output: 'index.html',
    boot: undefined,
    title: 'Grant Isom | Software Engineer · Applied AI',
    heading: 'Grant Isom',
  },
  {
    path: '/about/',
    output: 'about/index.html',
    boot: 'quest',
    title: 'Grant Quest: About me | Grant Isom',
    heading: 'Grant Isom: About me',
  },
  {
    path: '/blog/',
    output: 'blog/index.html',
    boot: 'devlog',
    title: 'Dev Log: Blog | Grant Isom',
    heading: 'Grant Isom: Blog',
  },
  {
    path: '/projects/',
    output: 'projects/index.html',
    boot: 'arcade',
    title: 'App Arcade: My apps | Grant Isom',
    heading: 'Grant Isom: My apps',
  },
  {
    path: '/skills/',
    output: 'skills/index.html',
    boot: 'skills',
    title: 'Skill Tree: AI skills | Grant Isom',
    heading: 'Grant Isom: AI skills',
  },
] as const;

const cartIds = CARTS.map(({ id }) => id);
const postPaths = routeFixture.routes
  .filter(({ kind }) => kind === 'post')
  .map(({ canonicalPath }) => canonicalPath);

async function built(output: string): Promise<CheerioAPI> {
  return load(await readFile(new URL(output, dist), 'utf8'));
}

async function exists(output: string): Promise<boolean> {
  try {
    await access(new URL(output, dist));
    return true;
  } catch {
    return false;
  }
}

function cartsIn($: CheerioAPI, selector: string): string[] {
  return $(selector)
    .map((_, node) => $(node).attr('data-cart'))
    .get();
}

describe('built console pages', () => {
  it.each(CONSOLE_PAGES)(
    'renders the console at $path with the right cartridge in the slot',
    async ({ output, boot, title, heading }) => {
      const $ = await built(output);
      const scene = $('main[data-grant-boy]');

      expect(scene).toHaveLength(1);
      expect($('head > title').text()).toBe(title);
      expect($('h1')).toHaveLength(1);
      expect($('h1').text().replace(/\s+/g, ' ').trim()).toBe(heading);
      expect(scene.attr('data-boot')).toBe(boot);
      expect(scene.attr('data-game-over')).toBeUndefined();
      expect($('meta[name="robots"]')).toHaveLength(0);

      expect(cartsIn($, 'button[data-cart]').toSorted()).toEqual(
        cartIds.toSorted(),
      );
      expect(cartsIn($, '[data-slot] button[data-cart]')).toEqual(
        boot ? [boot] : [],
      );
      for (const id of cartIds) {
        expect(
          cartsIn($, `li[data-bay="${id}"] button[data-cart]`),
          `shelf bay ${id}`,
        ).toEqual(id === boot ? [] : [id]);
      }
    },
  );

  it.each(CONSOLE_PAGES)(
    'ships the cartridge data and a plain booklet of every post at $path',
    async ({ output }) => {
      const $ = await built(output);
      const data = JSON.parse(
        $('script#gba-data[type="application/json"]').text(),
      ) as Record<
        'posts' | 'apps' | 'skills' | 'socials' | 'books' | 'reading',
        { href?: string }[]
      >;

      expect(data.posts).toHaveLength(23);
      expect(data.apps).toHaveLength(6);
      expect(data.skills).toHaveLength(7);
      expect(data.socials).toHaveLength(5);
      expect(data.books).toHaveLength(readingBooks.length);
      expect(data.reading).toHaveLength(reading.reading.length);
      expect(data.books.length).toBeGreaterThan(0);
      expect(data.posts.map(({ href }) => href).toSorted()).toEqual(
        postPaths.toSorted(),
      );

      expect(postPaths).toHaveLength(23);
      const booklet = $('details#booklet[data-booklet]');
      expect(booklet).toHaveLength(1);
      for (const path of postPaths) {
        expect(booklet.find(`a[href="${path}"]`), path).toHaveLength(1);
      }
      // Every star in the Star Shelf is also a line in the booklet.
      expect(
        booklet.find('a[href^="https://www.goodreads.com/book/show/"]'),
      ).toHaveLength(readingBooks.length + reading.reading.length);
    },
  );

  it('serves the not-found page as a noindex Game Over console', async () => {
    const $ = await built('404.html');
    const scene = $('main[data-grant-boy]');

    expect($('head > title').text()).toBe(
      'Game Over: page not found | Grant Isom',
    );
    expect($('h1')).toHaveLength(1);
    expect(scene.attr('data-game-over')).toBeDefined();
    expect(scene.attr('data-boot')).toBeUndefined();
    expect($('meta[name="robots"]').attr('content')).toMatch(/\bnoindex\b/);
    expect(cartsIn($, '.shelf button[data-cart]').toSorted()).toEqual(
      cartIds.toSorted(),
    );
    expect(cartsIn($, '[data-slot] button[data-cart]')).toEqual([]);
  });

  it('labels every cartridge with its title and one piece of art', async () => {
    const $ = await built('index.html');

    for (const { id, title } of CARTS) {
      const cart = $(`button[data-cart="${id}"]`);
      const picture = cart.find('img.cart-picture');
      const icon = cart.find('.cart-art svg');

      expect(cart.find('.cart-title').text(), id).toBe(title);
      expect(cart.hasClass('has-picture'), id).toBe(picture.length === 1);
      if (picture.length) {
        // The button already names the game, so the art stays decorative.
        expect(picture.attr('alt'), id).toBe('');
        expect(picture.attr('data-decorative'), id).toBe('true');
        expect(picture.attr('draggable'), id).toBe('false');
      } else {
        expect(icon, id).toHaveLength(1);
      }
    }
  });

  it('keeps the directory and error page output shapes a static host expects', async () => {
    expect(await exists('about.html')).toBe(false);
    expect(await exists('404/index.html')).toBe(false);
  });
});
