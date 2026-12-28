import { fingerLost, fingerUp, pointerDown } from './gesture';
import type { Button } from './types';

const KEYS: Record<string, Button> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  // People press the letter they see printed on the button, so A and B map
  // to themselves; X and Z are there for anyone with emulator muscle memory.
  KeyA: 'a',
  KeyX: 'a',
  Space: 'a',
  KeyB: 'b',
  KeyZ: 'b',
  Backspace: 'b',
  Enter: 'start',
  // Select has no key. Shift was tried, but Shift+Tab is how keyboard users
  // step backwards, and Select quits a game. Escape ejects instead.
  KeyL: 'l',
  KeyQ: 'l',
  KeyR: 'r',
  KeyE: 'r',
};

/** Standard-mapping gamepad button index to console button. */
const PAD: Record<number, Button> = {
  0: 'a',
  1: 'b',
  4: 'l',
  5: 'r',
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};

const DIRECTIONS: readonly Button[] = ['up', 'down', 'left', 'right'];
const REPEAT_DELAY = 320;
const REPEAT_EVERY = 95;

type Listener = (button: Button, repeat: boolean) => void;

/** Merges keyboard, on-screen buttons and gamepads into one stream of presses. */
export class Input {
  private readonly down = new Map<Button, Set<string>>();
  private readonly timers = new Map<Button, number>();
  private readonly padDown = new Set<Button>();
  onPress: Listener = () => {};
  onRelease: (button: Button) => void = () => {};
  /** Lets the console light up the matching on-screen button. */
  onChange: (button: Button, held: boolean) => void = () => {};
  /** A finger has lifted off a button: the first moment a touch counts as the user's doing. */
  onLift: () => void = () => {};
  /** Return false to let a key through to the page (typing, open dialogs). */
  accepts: (event: KeyboardEvent) => boolean = () => true;

  held(button: Button): boolean {
    return (this.down.get(button)?.size ?? 0) > 0;
  }

  /** `source` keeps a key and a finger on the same button from cancelling each other. */
  press(button: Button, source: string): void {
    const sources = this.down.get(button) ?? new Set<string>();
    this.down.set(button, sources);
    const wasHeld = sources.size > 0;
    sources.add(source);
    if (wasHeld) return;
    this.onChange(button, true);
    this.onPress(button, false);
    if (!DIRECTIONS.includes(button)) return;
    const repeat = () => {
      this.onPress(button, true);
      this.timers.set(button, window.setTimeout(repeat, REPEAT_EVERY));
    };
    this.timers.set(button, window.setTimeout(repeat, REPEAT_DELAY));
  }

  release(button: Button, source: string): void {
    const sources = this.down.get(button);
    if (!sources?.delete(source) || sources.size > 0) return;
    window.clearTimeout(this.timers.get(button));
    this.timers.delete(button);
    this.onChange(button, false);
    this.onRelease(button);
  }

  releaseAll(): void {
    for (const [button, sources] of this.down)
      for (const source of [...sources]) this.release(button, source);
  }

  bindKeyboard(): void {
    window.addEventListener('keydown', (event) => {
      const button = KEYS[event.code];
      if (!button || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!this.accepts(event)) return;
      event.preventDefault();
      if (!event.repeat) this.press(button, 'key');
    });
    window.addEventListener('keyup', (event) => {
      const button = KEYS[event.code];
      if (button) this.release(button, 'key');
    });
    window.addEventListener('blur', () => this.releaseAll());
  }

  bindButtons(root: HTMLElement): void {
    for (const element of root.querySelectorAll<HTMLElement>('[data-btn]')) {
      const button = element.dataset.btn as Button;
      const source = `pointer:${button}`;
      element.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        element.setPointerCapture(event.pointerId);
        // A finger going down is not yet the user's doing, as a mouse button
        // is, so a link it chooses waits for the lift: see gesture.ts.
        pointerDown(source, event.pointerType, () =>
          this.press(button, source),
        );
      });
      const lift = () => this.release(button, source);
      element.addEventListener('pointerup', (event) => {
        lift();
        if (event.pointerType === 'mouse') return;
        this.onLift();
        fingerUp(source, false);
      });
      element.addEventListener('pointercancel', () => {
        lift();
        fingerLost(source);
      });
      element.addEventListener('lostpointercapture', lift);
      element.addEventListener('contextmenu', (event) =>
        event.preventDefault(),
      );
      element.addEventListener('click', (event) => {
        // A tap ends in a click, which every browser counts as the user's.
        if (event.detail !== 0) return fingerUp(source, true);
        // Enter or Space on a focused button arrives as a click with no pointer.
        this.press(button, 'activate');
        this.release(button, 'activate');
      });
    }
  }

  /** Gamepads have no events for buttons, so this runs once a frame. */
  pollGamepads(): void {
    if (!navigator.getGamepads) return;
    const now = new Set<Button>();
    for (const pad of navigator.getGamepads()) {
      if (!pad) continue;
      pad.buttons.forEach((state, index) => {
        const button = PAD[index];
        if (button && state.pressed) now.add(button);
      });
      const [x = 0, y = 0] = pad.axes;
      if (x < -0.5) now.add('left');
      if (x > 0.5) now.add('right');
      if (y < -0.5) now.add('up');
      if (y > 0.5) now.add('down');
    }
    for (const button of now)
      if (!this.padDown.has(button)) this.press(button, 'pad');
    for (const button of this.padDown)
      if (!now.has(button)) this.release(button, 'pad');
    this.padDown.clear();
    for (const button of now) this.padDown.add(button);
  }
}
