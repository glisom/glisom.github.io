/*
 * A browser lets a page open a new tab, hand a link to another app or start
 * sound only while it is handling something the user did. A key or a mouse
 * button going down counts. A finger going down does not, because it may be
 * the start of a scroll: the browser waits until the finger lifts.
 *
 * The console's buttons act the moment they are pressed, which a game needs.
 * So a link chosen with the A button under a finger is not clicked there and
 * then, where the browser would quietly refuse it. It is kept, and clicked
 * when that finger comes back up.
 */

interface Chosen {
  link: HTMLElement;
  /** The press that chose it, by the name Input gives its sources. */
  source: string;
}

/** The press being run now, if a finger or a pen made it. */
let underFinger: string | undefined;
let chosen: Chosen | undefined;

/**
 * Runs the press of an on-screen button. Under a mouse it is the user's doing
 * already. Under a finger or a pen it is not, until the lift.
 */
export function pointerDown(
  source: string,
  pointerType: string,
  press: () => void,
): void {
  // Whatever an earlier press chose and never followed is forgotten.
  chosen = undefined;
  underFinger = pointerType === 'mouse' ? undefined : source;
  try {
    press();
  } finally {
    underFinger = undefined;
  }
}

/**
 * "Press A" on an item: a click. A link chosen under a finger waits for the
 * finger to lift; everything else is clicked at once.
 */
export function choose(item: HTMLElement): void {
  if (underFinger && item.tagName === 'A')
    chosen = { link: item, source: underFinger };
  else item.click();
}

/**
 * The finger behind `source` is up, so the link it chose can be followed.
 * `certain` is false for the lift itself, which not every browser counts as
 * the user's doing. One that does not, or cannot say, leaves the link for the
 * click that ends every tap, which they all count.
 */
export function fingerUp(source: string, certain: boolean): void {
  if (chosen?.source !== source) return;
  if (!certain && navigator.userActivation?.isActive !== true) return;
  const { link } = chosen;
  chosen = undefined;
  // The screen may have moved on while the finger was down.
  if (link.isConnected) link.click();
}

/** The press was taken away, by a call or a system gesture: follow nothing. */
export function fingerLost(source: string): void {
  if (chosen?.source === source) chosen = undefined;
}
