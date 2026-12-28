import { PERSON, person } from '../people';
import { h } from '../dom';
import { choose } from '../gesture';
import {
  SKY,
  buildSky,
  isFinished,
  monthAt,
  nextGroup,
  nextYear,
  reachOf,
  shortDay,
  starAt,
  type Sky,
  type Star,
} from '../stars/sky';
import type { Cart, CartContext } from '../types';

/** Star colors by rating: unrated, two or fewer, three, four, five. */
const TONES = [
  { core: '#d5d7ea', arm: '#8c90b8', tip: '#4d5078' },
  { core: '#ffe3da', arm: '#ff9a80', tip: '#a8503e' },
  { core: '#f2ecff', arm: '#c0a6ff', tip: '#6f58b8' },
  { core: '#ffffff', arm: '#a8dcff', tip: '#4f86c6' },
  { core: '#ffffff', arm: '#ffe58a', tip: '#c79a3a' },
] as const;
const TONE_NAMES = ['none', '1-2', '3', '4', '5'];
/** A book I am still reading: a ring that has not lit yet. */
const RING = { core: '#eafff6', edge: '#7ce8c3', dim: '#3c9c84' } as const;

/** The night, from the top of the sky down to the glow on the horizon. */
const NIGHT = [
  '#090722',
  '#0e0b30',
  '#151042',
  '#1e1656',
  '#2d1f6a',
  '#47307f',
  '#70438e',
  '#a85c8f',
  '#e08a72',
];
const LAND = '#0b0920';
const RIM = '#2c2260';
/** A 4 by 4 ordered dither, so one band of sky fades into the next. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** How long the sky takes to fill in, in frames. */
const INTRO = 60 * 10;

type G = CanvasRenderingContext2D;

function dot(g: G, x: number, y: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(x, y, 1, 1);
}

/** The sky, the dust and the hills never change, so they are painted once. */
function makeBackdrop(sky: Sky): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SKY.width;
  canvas.height = 160;
  const g = canvas.getContext('2d')!;

  for (let y = 0; y < SKY.ground; y++) {
    // The colors bunch up near the ground, where the glow is.
    const band = (y / SKY.ground) ** 2.2 * (NIGHT.length - 1);
    const lower = Math.floor(band);
    for (let x = 0; x < SKY.width; x++) {
      const step = band - lower > (BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16;
      dot(g, x, y, NIGHT[Math.min(NIGHT.length - 1, lower + Number(step))]!);
    }
  }

  // Faint dust behind the real stars. The same every time, like a real sky.
  let seed = 20240101;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let speck = 0; speck < 90; speck++) {
    const x = Math.floor(random() * SKY.width);
    const y = Math.floor(random() ** 1.5 * (SKY.bottom + 6));
    dot(g, x, y, random() < 0.3 ? '#5b58a6' : '#34306e');
  }

  g.fillStyle = LAND;
  g.fillRect(0, SKY.ground, SKY.width, 160 - SKY.ground);
  sky.ridge.forEach((height, x) => {
    if (!height) return;
    g.fillStyle = LAND;
    g.fillRect(x, SKY.ground - height, 1, height);
    dot(g, x, SKY.ground - height, RIM);
  });
  // A tick on the ground where each year begins.
  for (const { x } of sky.years) {
    g.fillStyle = '#6f6aa8';
    g.fillRect(x, SKY.ground + 1, 1, 8);
  }
  return canvas;
}

function paintStar(g: G, star: Star, dim: boolean): void {
  const { core, arm, tip } = TONES[star.tone]!;
  const { x, y, size } = star;
  for (let reach = 1; reach <= size; reach++) {
    const last = reach === size && size > 1;
    if (last && dim) continue;
    const color = last ? tip : arm;
    dot(g, x + reach, y, color);
    dot(g, x - reach, y, color);
    dot(g, x, y + reach, color);
    dot(g, x, y - reach, color);
  }
  // The longest books get a glint on the diagonals too.
  for (let reach = 1; reach <= size - 2; reach++) {
    const color = reach === size - 2 ? tip : arm;
    for (const [dx, dy] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const)
      dot(g, x + dx * reach, y + dy * reach, color);
  }
  dot(g, x, y, dim && size === 0 ? arm : core);
}

/** A diamond ring, with a middle that comes and goes while the book is open. */
function paintRing(g: G, star: Star, lit: boolean): void {
  const { x, y } = star;
  const reach = reachOf(star);
  for (let dx = -reach; dx <= reach; dx++) {
    const dy = reach - Math.abs(dx);
    dot(g, x + dx, y + dy, RING.edge);
    dot(g, x + dx, y - dy, RING.edge);
  }
  dot(g, x, y, lit ? RING.core : RING.dim);
}

/** A line between two stars; dotted unless its constellation is picked. */
function paintLine(g: G, from: Star, to: Star, picked: boolean): void {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let step = 1; step < steps; step++) {
    if (!picked && step % 2) continue;
    const x = Math.round(from.x + ((to.x - from.x) * step) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * step) / steps);
    dot(g, x, y, picked ? '#9db0ff' : '#4a4ea8');
  }
}

/**
 * Three years of reading as a night sky. Each star is a book, and a ring is
 * one still being read; the cartridge fills the sky in the order the books
 * were read, then lets you look around.
 */
export function createStarShelf(): Cart {
  let context: CartContext;
  let sky: Sky;
  let backdrop: HTMLCanvasElement;
  let sprites: Record<'left' | 'right' | 'up', HTMLCanvasElement[]>;
  let mode: 'intro' | 'look' = 'intro';
  let tick = 0;
  /** How far the intro has got, in frames. */
  let played = 0;
  /** How many stars are out. */
  let shown = 0;
  let picked = 0;
  let walker: number = SKY.left;
  let walking: 'left' | 'right' | 'up' = 'up';
  let lastChime = 0;
  let comet: { x: number; y: number; age: number } | null = null;
  const pops: { star: number; age: number }[] = [];

  let title: HTMLAnchorElement;
  let by: HTMLElement;
  let when: HTMLElement;
  let facts: HTMLElement;
  let count: HTMLElement;
  let status: HTMLElement;
  let hint: HTMLElement;
  let key: HTMLElement;

  const ui = () => context.ui;
  const number = (value: number) => value.toLocaleString('en-US');

  /** The books and pages of the finished stars that are out. */
  function showCount(): void {
    const out = sky.stars.slice(0, shown).filter(({ reading }) => !reading);
    const pages = out.reduce((sum, { book }) => sum + book.pages, 0);
    count.textContent = `${out.length} books  ${number(pages)} pages`;
  }

  function pips(rating: number): HTMLElement {
    if (!rating) return h('span', { class: 'stars-rating' }, 'Not rated');
    const row = h('span', {
      class: 'stars-rating',
      role: 'img',
      'aria-label': `${rating} out of 5`,
    });
    for (let pip = 1; pip <= 5; pip++)
      row.append(
        h('i', {
          class: rating >= pip ? 'is-on' : rating > pip - 1 ? 'is-half' : '',
        }),
      );
    return row;
  }

  /** Put one book in the panel under the sky. */
  function pick(index: number, quiet = false): void {
    const star = sky.stars[index];
    if (!star) return;
    const changed = index !== picked;
    picked = index;
    const { book } = star;
    const done = isFinished(book);
    const series = book.series ? `${book.series} ${book.number}` : '';
    title.textContent = book.title;
    title.href = `https://www.goodreads.com/book/show/${book.id}`;
    by.textContent = book.author;
    when.textContent = done ? shortDay(book.read) : 'Reading now';
    facts.replaceChildren(
      ...(done ? [pips(book.rating)] : []),
      h('span', {}, `${number(book.pages)} pages`),
      h('span', { class: 'stars-series' }, series),
    );
    status.textContent = [
      `${book.title} by ${book.author}.`,
      done ? `Finished ${shortDay(book.read)}.` : 'Reading now.',
      !done ? '' : book.rating ? `${book.rating} out of 5.` : 'Not rated.',
      `${number(book.pages)} pages.`,
      book.series ? `${book.series}, book ${book.number}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (changed && !quiet) context.sound.play('move');
  }

  /** The sky is full: hand over the controls. */
  function look(): void {
    mode = 'look';
    played = INTRO;
    shown = sky.stars.length;
    pops.length = 0;
    showCount();
    ui().classList.remove('is-filling');
    hint.replaceChildren(
      h('b', {}, 'A'),
      ' Goodreads',
      h('b', {}, 'B'),
      ' Games',
      h('span', {}, 'START Key'),
    );
    pick(sky.stars.length - 1, true);
  }

  function fill(): void {
    mode = 'intro';
    played = 0;
    shown = 0;
    walker = SKY.left;
    showKey(false);
    ui().classList.add('is-filling');
    by.textContent = '';
    when.textContent = '';
    facts.replaceChildren();
    title.removeAttribute('href');
    hint.replaceChildren(h('b', {}, 'A'), ' Skip', h('b', {}, 'B'), ' Games');
    showCount();
  }

  /** The key covers the book panel, so the panel steps aside for it. */
  function showKey(open: boolean): void {
    key.hidden = !open;
    ui().classList.toggle('has-key', open);
  }

  function toggleKey(): void {
    showKey(key.hidden);
    context.sound.play(key.hidden ? 'back' : 'select');
  }

  /** A click or tap on the sky picks the nearest star. */
  function onPoint(event: MouseEvent): void {
    if (mode !== 'look' || (event.target as Element).closest('a')) return;
    if (!key.hidden) return toggleKey();
    const box = ui().getBoundingClientRect();
    const star = starAt(
      sky,
      ((event.clientX - box.left) / box.width) * SKY.width,
      ((event.clientY - box.top) / box.height) * 160,
    );
    if (star >= 0) pick(star);
  }

  return {
    start(next) {
      context = next;
      sky = buildSky(context.data.books, context.data.reading);
      backdrop = makeBackdrop(sky);
      sprites = {
        left: [0, 1, 2].map((step) =>
          person('left', step as 0 | 1 | 2).toCanvas(),
        ),
        right: [0, 1, 2].map((step) =>
          person('right', step as 0 | 1 | 2).toCanvas(),
        ),
        up: [person('up', 0).toCanvas()],
      };
      ui().classList.add('screen-stars');

      title = h('a', {
        class: 'stars-title',
        target: '_blank',
        rel: 'noopener',
      });
      by = h('p', { class: 'stars-by' });
      when = h('p', { class: 'stars-when' });
      facts = h('p', { class: 'stars-facts' });
      count = h('p', { class: 'stars-count' });
      status = h('p', { class: 'sr-only', role: 'status' });
      hint = h('p', { class: 'lcd-hint' });
      key = h(
        'div',
        { class: 'stars-key', hidden: '' },
        h('h2', {}, 'How to read the sky'),
        h(
          'ul',
          {},
          h('li', {}, 'Each star is a book I finished.'),
          h(
            'li',
            {},
            'A ',
            h('span', { class: 'stars-ring' }, 'ring'),
            ' is one I am reading now.',
          ),
          h('li', {}, 'Left to right is when I read it.'),
          h('li', {}, 'Higher up was published later.'),
          h('li', {}, 'A bigger star is a longer book.'),
          h(
            'li',
            { class: 'stars-tones' },
            'Color is my rating',
            ...TONES.toReversed().map(({ arm }, index) =>
              h(
                'span',
                { style: `--tone:${arm}` },
                TONE_NAMES[TONES.length - 1 - index],
              ),
            ),
          ),
          h('li', {}, 'A line joins the books of a series.'),
          h('li', {}, 'The hills are pages read that month.'),
          h(
            'li',
            { class: 'stars-keys' },
            'Up, down: next series. L, R: next year.',
          ),
        ),
      );
      ui().append(
        h('header', { class: 'stars-head' }, h('h2', {}, 'Star Shelf'), count),
        h(
          'div',
          { class: 'stars-years', 'aria-hidden': 'true' },
          ...sky.years.map(({ year, x }) =>
            h('span', { style: `left:${x + 3}px` }, String(year)),
          ),
        ),
        h('div', { class: 'stars-panel' }, title, by, when, facts),
        hint,
        key,
        status,
      );
      ui().addEventListener('click', onPoint);

      if (!sky.stars.length) {
        mode = 'look';
        title.textContent = 'No books yet';
        count.textContent = '';
        return;
      }
      if (context.reducedMotion) look();
      else fill();
    },

    stop() {
      ui().removeEventListener('click', onPoint);
    },

    press(button, repeat) {
      if (!sky.stars.length) {
        if (button === 'b') context.quit();
        return;
      }
      if (mode === 'intro') {
        if (repeat) return;
        if (button === 'b') return context.quit();
        context.sound.play('select');
        return look();
      }
      if (!key.hidden) {
        if (!repeat && ['start', 'a', 'b'].includes(button)) toggleKey();
        return;
      }
      const last = sky.stars.length - 1;
      if (button === 'left') pick(picked ? picked - 1 : last);
      else if (button === 'right') pick(picked < last ? picked + 1 : 0);
      else if (button === 'up') pick(nextGroup(sky, picked, -1));
      else if (button === 'down') pick(nextGroup(sky, picked, 1));
      else if (button === 'l') pick(nextYear(sky, picked, -1));
      else if (button === 'r') pick(nextYear(sky, picked, 1));
      else if (repeat) return;
      else if (button === 'a') {
        context.sound.play('select');
        choose(title);
      } else if (button === 'b') context.quit();
      else if (button === 'start') toggleKey();
      else if (button === 'select' && !context.reducedMotion) fill();
    },

    update() {
      tick++;
      if (!sky.stars.length) return;
      for (const pop of pops) pop.age++;
      while (pops[0] && pops[0].age > 14) pops.shift();

      let goal = sky.stars[picked]!.x;
      if (mode === 'intro') {
        played++;
        const day = (played / INTRO) * sky.days;
        goal = SKY.left + ((SKY.right - SKY.left) * played) / INTRO;
        let came = false;
        while (shown < sky.stars.length && sky.stars[shown]!.day <= day) {
          pops.push({ star: shown, age: 0 });
          shown++;
          came = true;
        }
        if (came) {
          showCount();
          if (tick - lastChime > 5) {
            context.sound.play('blip');
            lastChime = tick;
          }
        }
        const month = monthAt(sky, day);
        if (title.textContent !== month) title.textContent = month;
        if (played >= INTRO) {
          context.sound.play('star');
          look();
        }
      } else if (!context.reducedMotion) {
        // Now and then something falls out of the sky.
        if (!comet && tick % 540 === 300)
          comet = { x: 60 + ((tick * 7) % 150), y: 4, age: 0 };
        if (comet && ++comet.age > 26) comet = null;
      }

      // The reader walks along the hills to stand under the picked star.
      const far = goal - walker;
      if (mode === 'intro') {
        walker = goal;
        walking = 'right';
      } else if (context.reducedMotion || Math.abs(far) < 0.6) {
        // Standing still, he looks up.
        walker = goal;
        walking = 'up';
      } else {
        walker += Math.sign(far) * Math.min(Math.abs(far), 1.6);
        walking = far > 0 ? 'right' : 'left';
      }
    },

    draw() {
      const { g, reducedMotion } = context;
      g.drawImage(backdrop, 0, 0);
      if (!sky.stars.length) return;
      const chosen = mode === 'look' ? sky.stars[picked]! : null;

      for (const [index, group] of sky.groups.entries())
        for (let link = 1; link < group.stars.length; link++) {
          const to = group.stars[link]!;
          if (to >= shown) break;
          paintLine(
            g,
            sky.stars[group.stars[link - 1]!]!,
            sky.stars[to]!,
            chosen?.group === index,
          );
        }

      for (let index = 0; index < shown; index++) {
        const star = sky.stars[index]!;
        if (star.reading) {
          // Its middle glows and fades, about once a second and a half.
          paintRing(g, star, reducedMotion || (tick + index * 37) % 96 < 56);
          continue;
        }
        const twinkle = !reducedMotion && (tick + index * 37) % 190 < 9;
        paintStar(g, star, twinkle);
      }

      // A star arrives with a ring that opens and fades.
      for (const { star, age } of pops) {
        const { x, y } = sky.stars[star]!;
        const reach = 2 + Math.floor(age / 3);
        const color = age < 8 ? '#ffffff' : '#8ea2ff';
        for (const [dx, dy] of [
          [reach, 0],
          [-reach, 0],
          [0, reach],
          [0, -reach],
        ] as const)
          dot(g, x + dx, y + dy, color);
      }

      if (chosen && (reducedMotion || tick % 48 < 34)) {
        // Brackets round the picked star.
        const reach = reachOf(chosen) + 3;
        g.fillStyle = '#ffffff';
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) {
            g.fillRect(chosen.x + sx * reach, chosen.y + sy * reach, 1, 1);
            g.fillRect(
              chosen.x + sx * (reach - 1),
              chosen.y + sy * reach,
              1,
              1,
            );
            g.fillRect(
              chosen.x + sx * reach,
              chosen.y + sy * (reach - 1),
              1,
              1,
            );
          }
      }

      if (comet)
        for (let tail = 0; tail < 6; tail++)
          dot(
            g,
            Math.round(comet.x - comet.age * 2.2 + tail * 2),
            Math.round(comet.y + comet.age * 1.1 - tail),
            tail ? '#8ea2ff' : '#ffffff',
          );

      const column = Math.max(0, Math.min(SKY.width - 1, Math.round(walker)));
      const frames = sprites[walking];
      const frame = frames[Math.floor(tick / 8) % frames.length]!;
      g.drawImage(
        frame,
        column - 8,
        SKY.ground - (sky.ridge[column] ?? 0) - (PERSON.h - 1),
      );
    },
  };
}
