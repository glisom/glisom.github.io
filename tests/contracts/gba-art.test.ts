import { describe, expect, it } from 'vitest';
import { CARTS, cartById } from '../../src/data/carts';
import { icon, ICONS, mailbox, signpost, tree } from '../../src/gba/art';
import {
  BABY,
  baby,
  GRANT,
  PERSON,
  person,
  robot,
  stork,
  type Look,
} from '../../src/gba/people';
import type { Pix } from '../../src/gba/pix';

function paintedPixels(sprite: Pix): number {
  let count = 0;
  for (let y = 0; y < sprite.h; y++)
    for (let x = 0; x < sprite.w; x++) if (sprite.get(x, y)) count += 1;
  return count;
}

const FACINGS = ['down', 'up', 'left', 'right'] as const;
const STEPS = [0, 1, 2] as const;

describe('console sprite data', () => {
  // Pix.art throws on a ragged row or an unknown palette key, so building
  // each sprite is what proves its rows are well formed.
  it.each(Object.keys(ICONS))(
    'builds the %s icon with painted pixels',
    (name) => {
      const sprite = icon(name);
      expect(paintedPixels(sprite)).toBeGreaterThan(0);
      expect(paintedPixels(sprite)).toBeLessThanOrEqual(sprite.w * sprite.h);
    },
  );

  const LOOKS: Record<string, Look> = {
    grant: GRANT,
    graduate: {
      ...GRANT,
      long: true,
      hat: { shape: 'grad', color: '#2b3a8c' },
    },
    roofer: {
      ...GRANT,
      shorts: false,
      hat: { shape: 'hard', color: '#ffc93c' },
    },
    coach: {
      ...GRANT,
      pack: undefined,
      hat: { shape: 'visor', color: '#1d5fa8' },
    },
  };

  it.each(Object.keys(LOOKS))(
    'builds the %s for every facing and walk frame',
    (name) => {
      const look = LOOKS[name]!;
      for (const facing of FACINGS)
        for (const step of STEPS) {
          const label = `${facing} step ${step}`;
          const sprite = person(facing, step, look);
          expect({ w: sprite.w, h: sprite.h }, label).toEqual(PERSON);
          expect(paintedPixels(sprite), label).toBeGreaterThan(100);
          // A foot is always on the ground, or walking would look like floating.
          const ground = Array.from({ length: sprite.w }, (_, x) =>
            sprite.get(x, PERSON.h - 1),
          );
          expect(ground.some(Boolean), label).toBe(true);
        }
      // Left is the mirror of right, so both face the way they walk.
      const right = person('right', 0, look);
      const left = person('left', 0, look);
      for (let y = 0; y < right.h; y++)
        for (let x = 0; x < right.w; x++)
          expect(left.get(right.w - 1 - x, y)).toBe(right.get(x, y));
    },
  );

  it('puts a coffee in his hand from every side without cutting it off', () => {
    for (const facing of FACINGS)
      for (const step of STEPS) {
        const sprite = person(facing, step, { ...GRANT, coffee: true });
        const cup = facing === 'down' || facing === 'left' ? 0 : 11;
        // The lid is outlined all the way across.
        for (let x = cup; x < cup + 5; x++)
          expect(sprite.get(x, 10), `${facing} step ${step}`).toBe('#1b1640');
        expect(sprite.toSvg()).not.toBe(person(facing, step, GRANT).toSvg());
      }
  });

  it('builds the crawling baby for every facing and step, hands on the floor', () => {
    for (const facing of FACINGS)
      for (const step of STEPS) {
        const sprite = baby(facing, step);
        const label = `${facing} step ${step}`;
        expect({ w: sprite.w, h: sprite.h }, label).toEqual(BABY);
        expect(
          Array.from({ length: BABY.w }, (_, x) =>
            sprite.get(x, BABY.h - 1),
          ).some(Boolean),
          label,
        ).toBe(true);
      }
    expect(baby('down', 0, true).toSvg()).not.toBe(baby('down', 0).toSvg());
  });

  it('closes the eyes of anyone who blinks', () => {
    expect(person('down', 0, GRANT, true).toSvg()).not.toBe(
      person('down', 0).toSvg(),
    );
    expect(robot(true).toSvg()).not.toBe(robot().toSvg());
    expect(stork(true, true).toSvg()).not.toBe(stork(true, false).toSvg());
  });

  it('builds the town props with painted pixels', () => {
    for (const [name, build] of Object.entries({ tree, signpost, mailbox })) {
      expect(paintedPixels(build()), name).toBeGreaterThan(0);
    }
  });

  it('refuses an icon name it does not know', () => {
    expect(() => icon('not-a-real-icon')).toThrow(/unknown icon/i);
  });

  it('serializes an icon to an SVG sized to its pixel grid', () => {
    const sprite = icon('quest');
    const svg = sprite.toSvg('cart-icon');

    expect(svg).toContain(`viewBox="0 0 ${sprite.w} ${sprite.h}"`);
    expect(svg).toContain('class="cart-icon"');
    expect(svg.match(/<rect /g)?.length).toBeGreaterThan(0);
  });
});

describe('cartridge metadata', () => {
  it('gives every cartridge a unique id, a unique address, and a label icon', () => {
    const ids = CARTS.map(({ id }) => id);
    const paths = CARTS.map(({ path }) => path);

    expect(ids).toEqual([
      'quest',
      'devlog',
      'arcade',
      'skills',
      'tennis',
      'stars',
      'link',
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(paths).size).toBe(paths.length);
    for (const cart of CARTS) {
      expect(Object.keys(ICONS), cart.id).toContain(cart.id);
      expect(cartById(cart.id)).toBe(cart);
    }
    expect(cartById('not-a-cartridge')).toBeUndefined();
  });
});
