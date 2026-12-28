import { h, shortDate } from '../dom';
import { Menu } from '../menu';
import type { Cart } from '../types';

/** The blog: every post in one scrolling list, grouped by year. */
export function createDevLog(): Cart {
  let menu: Menu;
  let yearStarts: number[] = [];
  let quit = () => {};

  return {
    start({ ui, data, sound, quit: leave }) {
      quit = leave;
      ui.classList.add('screen-devlog');
      const list = h('div', { class: 'devlog-list' });
      const summary = h('p', { class: 'devlog-summary' });
      const rows: HTMLElement[] = [];
      yearStarts = [];
      let year = '';

      for (const post of data.posts) {
        const postYear = post.date.slice(0, 4);
        if (postYear !== year) {
          year = postYear;
          yearStarts.push(rows.length);
          list.append(h('p', { class: 'devlog-year' }, year));
        }
        const row = h(
          'a',
          { class: 'devlog-row', href: post.href },
          h('span', { class: 'devlog-title' }, h('span', {}, post.title)),
          h('span', { class: 'devlog-date' }, shortDate(post.date)),
        );
        rows.push(row);
        list.append(row);
      }

      ui.append(
        h(
          'header',
          { class: 'lcd-bar' },
          h('h2', {}, 'Dev Log'),
          h('p', {}, `${data.posts.length} posts`),
        ),
        list,
        summary,
        h(
          'p',
          { class: 'lcd-hint' },
          h('b', {}, 'A'),
          ' Read',
          h('b', {}, 'L'),
          h('b', {}, 'R'),
          ' Year',
          h('b', {}, 'B'),
          ' Games',
        ),
      );

      menu = new Menu(rows, {
        sound,
        scroller: list,
        wrap: false,
        onChange: (index) => {
          summary.textContent = data.posts[index]!.summary;
          // A title too long for its row scrolls sideways while selected.
          for (const row of rows) row.classList.remove('is-marquee');
          const frame = rows[index]!.firstElementChild as HTMLElement;
          const overflow = frame.scrollWidth - frame.clientWidth;
          if (overflow > 2) {
            frame.style.setProperty('--shift', `${-overflow}px`);
            frame.style.setProperty('--time', `${2 + overflow / 22}s`);
            rows[index]!.classList.add('is-marquee');
          }
        },
      });
    },
    stop() {},
    press(button, repeat) {
      if (button === 'up') menu.move(-1);
      else if (button === 'down') menu.move(1);
      else if (button === 'a' && !repeat) menu.activate();
      else if (button === 'b' && !repeat) quit();
      else if (button === 'r' || button === 'right') {
        const next = yearStarts.find((start) => start > menu.index);
        if (next !== undefined) menu.select(next);
      } else if (button === 'l' || button === 'left') {
        const previous = yearStarts.findLast((start) => start < menu.index);
        if (previous !== undefined) menu.select(previous);
      }
    },
  };
}
