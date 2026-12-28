import { h, linkAttributes } from '../dom';
import { Menu } from '../menu';
import type { Cart } from '../types';

const DETAIL: Record<string, string> = {
  github: 'github.com/glisom',
  linkedin: 'linkedin.com/in/grantisom',
  twitter: 'x.com/grantisom',
  rss: 'grantisom.com/feed.xml',
  email: 'grant.isom@gmail.com',
};

/** Contact, dressed as the two-player cable. */
export function createLinkCable(): Cart {
  let menu: Menu;
  let quit = () => {};

  return {
    start({ ui, data, sound, quit: leave }) {
      quit = leave;
      ui.classList.add('screen-link');
      const rows = data.socials.map((social) =>
        h(
          'a',
          { class: 'link-row', ...linkAttributes(social.href) },
          h('span', { class: 'link-label' }, social.label),
          h('span', { class: 'link-detail' }, DETAIL[social.id] ?? ''),
        ),
      );
      ui.append(
        h(
          'header',
          { class: 'lcd-bar' },
          h('h2', {}, 'Link Cable'),
          h('p', {}, 'Player 2: you'),
        ),
        h(
          'div',
          { class: 'link-art', 'aria-hidden': 'true' },
          h('span', { class: 'link-unit' }),
          h('span', { class: 'link-wire' }, h('i', {})),
          h('span', { class: 'link-unit' }),
        ),
        h('div', { class: 'link-list' }, ...rows),
        h(
          'p',
          { class: 'lcd-hint' },
          h('b', {}, 'A'),
          ' Connect',
          h('b', {}, 'B'),
          ' Games',
        ),
      );
      menu = new Menu(rows, { sound });
    },
    stop() {},
    press(button, repeat) {
      if (button === 'up') menu.move(-1);
      else if (button === 'down') menu.move(1);
      else if (button === 'a' && !repeat) menu.activate();
      else if (button === 'b' && !repeat) quit();
    },
  };
}
