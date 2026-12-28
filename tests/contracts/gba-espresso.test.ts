import { describe, expect, it } from 'vitest';
import { brew, readout, TARGET, type Brew } from '../../src/gba/quest/espresso';
import {
  bar,
  CUP,
  locked,
  portafilter,
  stoneware,
  tamper,
} from '../../src/gba/quest/machine';

/** Run the clock until something is true, or fail rather than hang. */
function until(game: Brew, reached: () => boolean): void {
  for (let i = 0; i < 2000; i++) {
    if (reached()) return;
    game.tick();
  }
  throw new Error(`Stuck at ${game.stage}`);
}

/** Start the step if it waits to be started, then press at a good moment. */
function nail(game: Brew): void {
  if (!game.running) game.press();
  until(game, () => game.ready);
  expect(game.press()).toBe('good');
}

describe('the espresso machine behind the coffee cart', () => {
  it('makes a coffee from three well-timed presses', () => {
    const game = brew();
    nail(game);
    expect(game.stage).toBe('tamp');
    nail(game);
    expect(game.stage).toBe('lock');
    // Nothing to press while the handle swings in.
    expect(game.press()).toBeNull();
    until(game, () => game.stage === 'pull');
    nail(game);
    expect(game.stage).toBe('done');
    expect(game.value).toBeGreaterThanOrEqual(TARGET.pull.from);
    expect(game.value).toBeLessThanOrEqual(TARGET.pull.to);
    expect(game.press()).toBe('leave');
  });

  it('sends a bad press back to the start of the same step, and says why', () => {
    const game = brew();
    game.press();
    game.tick();
    expect(game.press()).toBe('miss');
    expect(game.stage).toBe('grind');
    expect(game.message).toMatch(/^Too little/);
    expect(game.running).toBe(false);

    game.press();
    until(game, () => game.value > 21);
    expect(game.press()).toBe('miss');
    expect(game.message).toMatch(/^Too much/);
  });

  it('stops by itself when nobody presses', () => {
    const game = brew();
    game.press();
    until(game, () => !game.running);
    expect(game.stage).toBe('grind');
    expect(game.message).toMatch(/^Too much/);
  });

  it('gets easier with every miss', () => {
    const windowAfter = (misses: number) => {
      const game = brew();
      for (let i = 0; i < misses; i++) {
        game.press();
        game.press();
      }
      game.press();
      let frames = 0;
      while (game.running) {
        if (game.ready) frames++;
        game.tick();
      }
      return frames;
    };
    // A third of a second even on the first try.
    expect(windowAfter(0)).toBeGreaterThanOrEqual(19);
    expect(windowAfter(3)).toBeGreaterThan(windowAfter(0));
  });

  it('reads like the real display', () => {
    expect(readout('grind', 18)).toBe('18.0');
    expect(readout('pull', 4.9)).toBe('0:04');
    expect(readout('done', 28.2)).toBe('0:28');
  });

  it('draws the bar edge to edge, and every part of it', () => {
    const scene = bar();
    expect([scene.w, scene.h]).toEqual([240, 160]);
    for (let y = 0; y < scene.h; y++)
      for (let x = 0; x < scene.w; x++)
        expect(scene.get(x, y), `${x},${y}`).toBeTruthy();
    for (const part of [portafilter(), locked(), tamper(), stoneware()])
      expect(part.toSvg()).toContain('<rect');
    expect(CUP.y + CUP.h).toBeLessThanOrEqual(116);
  });
});
