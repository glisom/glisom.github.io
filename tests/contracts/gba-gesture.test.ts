import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  choose,
  fingerLost,
  fingerUp,
  pointerDown,
} from '../../src/gba/gesture';

const A = 'pointer:a';

function item(tagName: 'A' | 'BUTTON', isConnected = true) {
  const click = vi.fn();
  return {
    element: { tagName, isConnected, click } as unknown as HTMLElement,
    click,
  };
}

/** What the browser says about the lift of a finger. */
function liftCounts(isActive: boolean | undefined): void {
  vi.stubGlobal(
    'navigator',
    isActive === undefined ? {} : { userActivation: { isActive } },
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('choosing an item with the A button', () => {
  it('clicks at once for a key, a gamepad or a mouse', () => {
    const byKey = item('A');
    choose(byKey.element);
    expect(byKey.click).toHaveBeenCalledTimes(1);

    const byMouse = item('A');
    pointerDown(A, 'mouse', () => choose(byMouse.element));
    expect(byMouse.click).toHaveBeenCalledTimes(1);
  });

  it('clicks a button at once even under a finger', () => {
    const tile = item('BUTTON');
    pointerDown(A, 'touch', () => choose(tile.element));
    expect(tile.click).toHaveBeenCalledTimes(1);
  });

  it('keeps a link chosen under a finger until that finger lifts', () => {
    liftCounts(true);
    for (const pointer of ['touch', 'pen']) {
      const link = item('A');
      pointerDown(A, pointer, () => choose(link.element));
      expect(link.click, pointer).not.toHaveBeenCalled();

      fingerUp(A, false);
      expect(link.click, pointer).toHaveBeenCalledTimes(1);

      // The click that ends the tap finds nothing left to follow.
      fingerUp(A, true);
      expect(link.click, pointer).toHaveBeenCalledTimes(1);
    }
  });

  it('waits for the click when the browser does not count the lift', () => {
    for (const counts of [false, undefined]) {
      liftCounts(counts);
      const link = item('A');
      pointerDown(A, 'touch', () => choose(link.element));

      fingerUp(A, false);
      expect(link.click).not.toHaveBeenCalled();

      fingerUp(A, true);
      expect(link.click).toHaveBeenCalledTimes(1);
    }
  });

  it('follows nothing when the press is taken away', () => {
    const link = item('A');
    pointerDown(A, 'touch', () => choose(link.element));
    fingerLost(A);
    fingerUp(A, true);
    expect(link.click).not.toHaveBeenCalled();
  });

  it('follows nothing when the screen moved on while the finger was down', () => {
    const link = item('A', false);
    pointerDown(A, 'touch', () => choose(link.element));
    fingerUp(A, true);
    expect(link.click).not.toHaveBeenCalled();
  });

  it('follows a link only when the finger that chose it lifts', () => {
    const link = item('A');
    pointerDown(A, 'touch', () => choose(link.element));
    fingerUp('pointer:b', true);
    expect(link.click).not.toHaveBeenCalled();
    fingerUp(A, true);
    expect(link.click).toHaveBeenCalledTimes(1);
  });

  it('forgets a link that was never followed once the button is pressed again', () => {
    liftCounts(false);
    const stale = item('A');
    pointerDown(A, 'touch', () => choose(stale.element));
    fingerUp(A, false);

    // A mouse press on the same button ends in a click of its own.
    pointerDown(A, 'mouse', () => {});
    fingerUp(A, true);
    expect(stale.click).not.toHaveBeenCalled();
  });
});
