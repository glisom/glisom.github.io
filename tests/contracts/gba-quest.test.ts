import { describe, expect, it } from 'vitest';
import { SPOTS } from '../../src/gba/carts/quest';
import {
  boastText,
  COUNT_FRAMES,
  HOUSE,
  HOUSES,
  SETTLED,
  type Fill,
} from '../../src/gba/quest/houses';

describe('the houses in Grant Quest', () => {
  it('has something to read behind every door', () => {
    for (const { id } of HOUSES)
      expect(SPOTS[id]?.pages.length, id).toBeTruthy();
  });

  it('stands the houses clear of each other, with a tile between', () => {
    const lefts = HOUSES.map(({ x }) => x);
    lefts.slice(1).forEach((x, i) => {
      expect(x - lefts[i]!, HOUSES[i + 1]!.id).toBeGreaterThan(HOUSE.w / 16);
    });
  });

  it('counts a boast up from nothing and stops on the real number', () => {
    const boast = { count: 102, before: '$', after: 'k' };
    expect(boastText(boast, 0)).toBe('$0k');
    expect(boastText(boast, COUNT_FRAMES)).toBe('$102k');
    expect(boastText(boast, SETTLED)).toBe('$102k');
    expect(boastText({ before: 'Level up!' }, 0)).toBe('Level up!');
  });

  it('only ever paints real sizes, at any point in an animation', () => {
    for (const house of HOUSES) {
      let painted = 0;
      const fill: Fill = (color, x, y, w, h) => {
        painted += 1;
        expect(color, house.id).toMatch(/^(#[0-9a-f]{6}|rgba\(.+\))$/);
        expect([x, y].every(Number.isFinite), house.id).toBe(true);
        expect(Math.min(w, h), house.id).toBeGreaterThan(0);
      };
      house.build?.(fill);
      for (let tick = 0; tick < 300; tick += 7) {
        house.idle?.(fill, tick);
        house.knock?.(fill, tick);
      }
      expect(painted, house.id).toBeGreaterThan(0);
    }
  });
});
