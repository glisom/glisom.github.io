import { ICONS, icon } from '../art';
import { h, linkAttributes } from '../dom';
import { Menu } from '../menu';
import type { AppEntry, Cart } from '../types';

const ICON_FOR: Record<string, string> = {
  'math-run': 'mathrun',
  listwithme: 'listwithme',
  'hermes-ios': 'hermes',
  healthql: 'healthql',
  vampire: 'vampire',
  'drift-dreams': 'drift',
};
const TILE_FOR: Record<string, string> = {
  'math-run': '#1f9d55',
  listwithme: '#2f6fde',
  'hermes-ios': '#1b1640',
  healthql: '#ffe3e2',
  vampire: '#5a4fb0',
  'drift-dreams': '#1d2a5c',
};
const COLUMNS = 3;

/** A character-select screen where the roster is the apps. */
export function createArcade(): Cart {
  let apps: Menu;
  let links: Menu | null = null;
  let linkList: HTMLElement;
  let inLinks = false;
  let quit = () => {};
  let showApp: (index: number) => void = () => {};

  return {
    start({ ui, data, sound, quit: leave }) {
      quit = leave;
      ui.classList.add('screen-arcade');
      const name = h('h3', { class: 'arcade-name' });
      const status = h('p', { class: 'arcade-status' });
      const platform = h('p', { class: 'arcade-platform' });
      const summary = h('p', { class: 'arcade-summary' });
      linkList = h('div', { class: 'arcade-links' });

      const tiles = data.apps.map((app) => {
        const art = ICONS[ICON_FOR[app.id] ?? '']
          ? ICON_FOR[app.id]!
          : 'arcade';
        const tile = h('button', {
          class: 'arcade-tile',
          type: 'button',
          'aria-label': app.title,
          style: `--tile:${TILE_FOR[app.id] ?? '#5a4fb0'}`,
          html: icon(art).toSvg(),
        });
        return tile;
      });

      const fillLinks = (app: AppEntry) => {
        const rows = app.links.map((link) =>
          h(
            'a',
            { class: 'arcade-link', ...linkAttributes(link.href) },
            link.label,
          ),
        );
        linkList.replaceChildren(
          ...(rows.length
            ? rows
            : [h('p', { class: 'arcade-nolink' }, 'No public download yet.')]),
        );
        links = rows.length ? new Menu(rows, { sound }) : null;
        links?.current?.classList.remove('is-selected');
      };

      showApp = (index) => {
        const app = data.apps[index]!;
        name.textContent = app.title;
        status.textContent = app.status;
        status.dataset.live = String(/available/i.test(app.status));
        platform.textContent = app.platform;
        summary.textContent = app.summary;
        // Another app has another list of links; nothing in it is chosen yet.
        inLinks = false;
        fillLinks(app);
      };

      ui.append(
        h(
          'header',
          { class: 'lcd-bar' },
          h('h2', {}, 'App Arcade'),
          h('p', {}, 'Choose an app'),
        ),
        h('div', { class: 'arcade-grid' }, ...tiles),
        h('div', { class: 'arcade-card' }, name, status, platform, summary),
        linkList,
        h(
          'p',
          { class: 'lcd-hint' },
          h('b', {}, 'A'),
          ' Open',
          h('b', {}, 'B'),
          ' Back',
        ),
      );

      apps = new Menu(tiles, { sound, wrap: false, onChange: showApp });
      tiles.forEach((tile, index) =>
        tile.addEventListener('click', () => {
          apps.select(index, true);
          enterLinks();
        }),
      );
      // Hovering or tabbing straight to a link counts as entering the list.
      linkList.addEventListener('pointerover', () => (inLinks = true));
      linkList.addEventListener('focusin', () => (inLinks = true));
      linkList.addEventListener('pointerleave', () => {
        if (!linkList.contains(document.activeElement)) leaveLinks();
      });
    },
    stop() {},
    press(button, repeat) {
      if (inLinks && links) {
        if (button === 'up') links.move(-1);
        else if (button === 'down') links.move(1);
        else if (button === 'a' && !repeat) links.activate();
        else if (button === 'b' && !repeat) leaveLinks();
        return;
      }
      if (button === 'left') apps.move(-1);
      else if (button === 'right') apps.move(1);
      else if (button === 'up') apps.move(-COLUMNS);
      else if (button === 'down') apps.move(COLUMNS);
      else if (button === 'a' && !repeat) enterLinks();
      else if (button === 'b' && !repeat) quit();
    },
  };

  function enterLinks(): void {
    if (!links) return;
    // Keyboard focus goes along, so Enter opens the link and not the tile again.
    const fromTile = document.activeElement === apps.current;
    inLinks = true;
    links.select(0, true);
    links.current?.classList.add('is-selected');
    if (fromTile) links.current?.focus({ preventScroll: true });
  }

  function leaveLinks(): void {
    const fromLink = linkList.contains(document.activeElement);
    inLinks = false;
    links?.current?.classList.remove('is-selected');
    if (fromLink) apps.current?.focus({ preventScroll: true });
  }
}
