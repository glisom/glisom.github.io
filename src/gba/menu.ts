import { choose } from './gesture';
import type { Sound } from './types';

interface MenuOptions {
  sound: Sound;
  /** Scroll container to keep the selected item inside, if the list is longer than the screen. */
  scroller?: HTMLElement;
  onChange?: (index: number) => void;
  wrap?: boolean;
}

/**
 * One selection shared by every way of pointing at an item: d-pad, mouse
 * hover, touch and keyboard focus. The items are real links or buttons, so
 * "press A" is just a click on the selected one, made when the browser will
 * honor it (see gesture.ts).
 */
export class Menu {
  index = 0;
  private readonly items: HTMLElement[];
  private readonly options: MenuOptions;

  constructor(items: HTMLElement[], options: MenuOptions) {
    this.items = items;
    this.options = options;
    items.forEach((item, index) => {
      // One tab stop for the whole list: Tab lands on the selected item and
      // the d-pad moves from there.
      item.tabIndex = -1;
      // Hover selects without scrolling: a list that moves under a still
      // pointer puts a new row beneath it, which would select and scroll again.
      item.addEventListener('pointerenter', () =>
        this.select(index, true, false),
      );
      item.addEventListener('focus', () => this.select(index, true));
    });
    this.select(0, true);
  }

  get current(): HTMLElement | undefined {
    return this.items[this.index];
  }

  select(index: number, quiet = false, reveal = true): void {
    if (index < 0 || index >= this.items.length) return;
    const changed = index !== this.index;
    const previous = this.items[this.index];
    previous?.classList.remove('is-selected');
    if (previous) previous.tabIndex = -1;
    this.index = index;
    const item = this.items[index]!;
    item.classList.add('is-selected');
    item.tabIndex = 0;
    // Keyboard focus follows the selection once it is inside the list.
    const focused = document.activeElement;
    if (focused !== item && this.items.includes(focused as HTMLElement))
      item.focus({ preventScroll: true });
    if (reveal) this.reveal(item);
    if (changed && !quiet) this.options.sound.play('move');
    if (changed || quiet) this.options.onChange?.(index);
  }

  move(delta: number): void {
    const count = this.items.length;
    if (count === 0) return;
    let next = this.index + delta;
    if (this.options.wrap ?? true) next = (next + count) % count;
    else next = Math.max(0, Math.min(count - 1, next));
    this.select(next);
  }

  activate(): void {
    this.options.sound.play('select');
    if (this.current) choose(this.current);
  }

  private reveal(item: HTMLElement): void {
    const scroller = this.options.scroller;
    if (!scroller) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    // Leave one row of context above so group headings stay visible.
    if (top - item.offsetHeight < scroller.scrollTop)
      scroller.scrollTop = Math.max(0, top - item.offsetHeight);
    else if (bottom > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = bottom - scroller.clientHeight;
  }
}
