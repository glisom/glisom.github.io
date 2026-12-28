import { describe, expect, it } from 'vitest';
import { CARTS, cartById } from '../../src/data/carts';
import { hero, icon, ICONS, mailbox, signpost, tree } from '../../src/gba/art';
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

  it('builds the hero for every facing and walk frame', () => {
    for (const facing of FACINGS) {
      for (const step of STEPS) {
        const sprite = hero(facing, step);
        expect({ w: sprite.w, h: sprite.h }, `${facing} step ${step}`).toEqual({
          w: 16,
          h: 16,
        });
        expect(paintedPixels(sprite), `${facing} step ${step}`).toBeGreaterThan(
          0,
        );
      }
    }
    // Left is the mirror of right, so both face the way they walk.
    const right = hero('right', 0);
    const left = hero('left', 0);
    for (let y = 0; y < right.h; y++)
      for (let x = 0; x < right.w; x++)
        expect(left.get(right.w - 1 - x, y)).toBe(right.get(x, y));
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
