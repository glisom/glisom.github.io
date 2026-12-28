import type { CartId, CartMeta } from '../../data/carts';
import { icon } from '../art';
import { h } from '../dom';
import { Menu } from '../menu';
import type { Cart } from '../types';

/** What the screen shows with no cartridge in: a list of the games on the shelf. */
export function createSystemMenu(
  carts: readonly CartMeta[],
  insert: (id: CartId) => void,
  returning: boolean,
): Cart {
  let menu: Menu;
  return {
    start({ ui, sound }) {
      ui.classList.add('screen-system');
      const blurb = h('p', { class: 'system-blurb' });
      const rows = carts.map((cart) =>
        h(
          'button',
          { class: 'system-row', type: 'button' },
          h('span', { class: 'system-icon', html: icon(cart.id).toSvg() }),
          h('span', { class: 'system-title' }, cart.title),
          h('span', { class: 'system-plain' }, cart.plain),
        ),
      );
      rows.forEach((row, index) =>
        row.addEventListener('click', () => insert(carts[index]!.id)),
      );
      ui.append(
        h(
          'header',
          { class: 'system-head' },
          h(
            'p',
            { class: 'system-brand' },
            'Grant Boy ',
            h('i', {}, 'Advance'),
          ),
          h(
            'p',
            { class: 'system-prompt' },
            returning ? 'Pick another game' : 'Pick a game',
          ),
        ),
        h('div', { class: 'system-list' }, ...rows),
        blurb,
        h(
          'p',
          { class: 'lcd-hint' },
          h('b', {}, 'A'),
          ' Play',
          h('span', {}, 'or drop a cartridge in'),
        ),
      );
      menu = new Menu(rows, {
        sound,
        onChange: (index) => (blurb.textContent = carts[index]!.blurb),
      });
    },
    stop() {},
    press(button) {
      if (button === 'up') menu.move(-1);
      else if (button === 'down') menu.move(1);
      else if (button === 'a' || button === 'start') menu.activate();
    },
  };
}
