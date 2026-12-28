/*
 * The layout of the Star Shelf: every book I finished becomes a star. This
 * file only decides where things go, so it runs anywhere; the cartridge does
 * the drawing.
 *
 *   across   when I finished it
 *   up       how recently it was published (old books sit near the horizon)
 *   size     how long it is
 *   tone     what I rated it
 *   lines    books in one series, in the order I read them
 *   hills    how many pages I read around that time
 *   rings    books I am reading now, at the day the list was made
 */
import type { BookEntry, CurrentBook } from '../types';

/** Where things sit on the 240 by 160 screen. */
export const SKY = {
  width: 240,
  left: 9,
  right: 231,
  top: 15,
  bottom: 84,
  /** The flat ground the hills stand on. */
  ground: 110,
  /** How tall the tallest hill is. */
  hill: 16,
} as const;

const DAY = 86_400_000;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface Star {
  book: BookEntry | CurrentBook;
  /** Still being read, so it is drawn as a ring and counts for no pages. */
  reading: boolean;
  x: number;
  y: number;
  /** Days from the first of January of the first year. */
  day: number;
  /** 0 to 4: a short story is a speck, a 900-page book a flare. */
  size: number;
  /** 0 is unrated; 1 to 4 run from two stars or fewer up to five. */
  tone: number;
  /** Which constellation it is part of, or -1. */
  group: number;
}

export interface Constellation {
  name: string;
  /** Star numbers, in reading order. */
  stars: number[];
}

export interface Sky {
  /** In the order I read them; the ones I am reading now come last. */
  stars: Star[];
  groups: Constellation[];
  /** How tall the hills are in each of the 240 columns. */
  ridge: number[];
  years: { year: number; x: number }[];
  /** How many days the sky runs across. */
  days: number;
  /** Pages of the finished books. */
  pages: number;
}

/** A finished book has the day it was finished. */
export const isFinished = (book: Star['book']): book is BookEntry =>
  'read' in book;

/** How far a star is drawn from its middle: a ring is wider than its star. */
export const reachOf = ({ size, reading }: Pick<Star, 'size' | 'reading'>) =>
  reading ? Math.max(2, size + 1) : size;

/** Days since 1970 for a YYYY-MM-DD date. */
export const dayOf = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;

export function sizeOf(pages: number): number {
  if (pages < 120) return 0;
  if (pages < 350) return 1;
  if (pages < 600) return 2;
  if (pages < 900) return 3;
  return 4;
}

export function toneOf(rating: number): number {
  if (rating <= 0) return 0;
  if (rating < 3) return 1;
  if (rating < 4) return 2;
  if (rating < 5) return 3;
  return 4;
}

/** Stars that would sit on top of each other move apart, up and down only. */
function spread(stars: Star[]): void {
  for (let pass = 0; pass < 120; pass++) {
    let moved = false;
    for (let i = 0; i < stars.length; i++)
      for (let j = i + 1; j < stars.length; j++) {
        const a = stars[i]!;
        const b = stars[j]!;
        const room = a.size + b.size + 3;
        if (Math.abs(a.x - b.x) >= room) continue;
        const gap = b.y - a.y;
        if (Math.abs(gap) >= room) continue;
        const push = (room - Math.abs(gap)) / 2 + 0.01;
        const way = gap >= 0 ? 1 : -1;
        a.y -= way * push;
        b.y += way * push;
        moved = true;
      }
    for (const star of stars)
      star.y = Math.max(SKY.top, Math.min(SKY.bottom, star.y));
    if (!moved) break;
  }
}

/**
 * A ring takes the free spot nearest where it belongs. The finished stars
 * stay put, so starting a book never rearranges the sky.
 */
function settle(ring: Star, others: readonly Star[]): void {
  const clear = (y: number) =>
    others.every(
      (other) =>
        Math.abs(other.x - ring.x) >= reachOf(other) + reachOf(ring) + 3 ||
        Math.abs(other.y - y) >= reachOf(other) + reachOf(ring) + 3,
    );
  const home = Math.max(SKY.top, Math.min(SKY.bottom, Math.round(ring.y)));
  ring.y = home;
  for (let step = 0; step <= SKY.bottom - SKY.top; step++)
    for (const y of [home - step, home + step])
      if (y >= SKY.top && y <= SKY.bottom && clear(y)) {
        ring.y = y;
        return;
      }
}

export function buildSky(
  books: readonly BookEntry[],
  reading: readonly CurrentBook[] = [],
): Sky {
  const read = [...books].sort((a, b) => a.read.localeCompare(b.read));
  if (!read.length)
    return { stars: [], groups: [], ridge: [], years: [], days: 0, pages: 0 };

  const firstYear = Number(read[0]!.read.slice(0, 4));
  const lastYear = Number(read.at(-1)!.read.slice(0, 4));
  const start = dayOf(`${firstYear}-01-01`);
  const days = dayOf(`${lastYear + 1}-01-01`) - start;
  const across = (day: number) =>
    SKY.left + ((SKY.right - SKY.left) * day) / days;

  // Age on a log scale: the last few years get most of the sky, and a book
  // from 1926 still has somewhere to go.
  const ageOf = (book: Star['book']) =>
    Math.max(1, lastYear + 1 - book.published);
  const oldest = Math.max(2, ...read.map(ageOf));
  const height = (book: Star['book']) =>
    SKY.top +
    ((SKY.bottom - SKY.top) * Math.log(ageOf(book))) / Math.log(oldest);

  const stars: Star[] = read.map((book) => {
    const day = dayOf(book.read) - start;
    return {
      book,
      reading: false,
      day,
      x: Math.round(across(day + 0.5)),
      y: height(book),
      size: sizeOf(book.pages),
      tone: toneOf(book.rating),
      group: -1,
    };
  });
  spread(stars);
  for (const star of stars) star.y = Math.round(star.y);

  // What I am reading now sits where the list ends: the day it was made, but
  // never before the last finished book or past the edge of the sky.
  const latest = stars.at(-1)!.day;
  for (const book of reading) {
    const day = Math.min(days - 1, Math.max(latest, dayOf(book.asOf) - start));
    const ring: Star = {
      book,
      reading: true,
      day,
      x: Math.round(across(day + 0.5)),
      y: height(book),
      size: sizeOf(book.pages),
      tone: 0,
      group: -1,
    };
    settle(ring, stars);
    stars.push(ring);
  }

  const groups: Constellation[] = [];
  const bySeries = new Map<string, number[]>();
  stars.forEach(({ book }, index) => {
    if (!book.series) return;
    bySeries.set(book.series, [...(bySeries.get(book.series) ?? []), index]);
  });
  for (const [name, members] of bySeries) {
    if (members.length < 2) continue;
    for (const member of members) stars[member]!.group = groups.length;
    groups.push({ name, stars: members });
  }

  // Each book's pages are spread over about a month either side of the day
  // it was finished, which turns a row of dates into rolling hills.
  const reach = 7;
  const heights = Array.from({ length: SKY.width }, (_, column) =>
    stars.reduce(
      (sum, { x, book, reading }) =>
        reading
          ? sum
          : sum + book.pages * Math.max(0, 1 - Math.abs(x - column) / reach),
      0,
    ),
  );
  const peak = Math.max(1, ...heights);
  const ridge = heights.map((height) =>
    Math.round(SKY.hill * Math.sqrt(height / peak)),
  );

  const years = [];
  for (let year = firstYear; year <= lastYear; year++)
    years.push({
      year,
      x: Math.round(across(dayOf(`${year}-01-01`) - start)),
    });

  return {
    stars,
    groups,
    ridge,
    years,
    days,
    pages: read.reduce((sum, book) => sum + book.pages, 0),
  };
}

/** "March 2025" for a day counted from the start of the sky. */
export function monthAt(sky: Sky, day: number): string {
  const first = sky.years[0];
  if (!first) return '';
  const clamped = Math.max(0, Math.min(sky.days - 1, day));
  const date = new Date((dayOf(`${first.year}-01-01`) + clamped) * DAY);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "2 Dec 2026" */
export function shortDay(iso: string): string {
  const [year = '', month = '1', day = '1'] = iso.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]!.slice(0, 3)} ${year}`;
}

/** The star nearest a point on the screen, if one is within reach. */
export function starAt(sky: Sky, x: number, y: number, reach = 9): number {
  let best = -1;
  let nearest = reach;
  sky.stars.forEach((star, index) => {
    const far = Math.hypot(star.x - x, star.y - y);
    if (far < nearest) {
      nearest = far;
      best = index;
    }
  });
  return best;
}

/** The next of these stars after `from` (or the one before), going round. */
function hop(firsts: number[], from: number, step: 1 | -1): number {
  if (!firsts.length) return from;
  const ahead =
    step > 0
      ? firsts.find((first) => first > from)
      : firsts.findLast((first) => first < from);
  return ahead ?? (step > 0 ? firsts[0]! : firsts.at(-1)!);
}

/**
 * The first star of the next constellation after this star (or the one
 * before it, for `step` -1), going round at the ends.
 */
export function nextGroup(sky: Sky, from: number, step: 1 | -1): number {
  return hop(
    sky.groups.map((group) => group.stars[0]!),
    from,
    step,
  );
}

/**
 * The first book of the next year (or of the year before), going round. What
 * I am reading now is one more stop after the last year.
 */
export function nextYear(sky: Sky, from: number, step: 1 | -1): number {
  const stop = ({ book }: Star) =>
    isFinished(book) ? book.read.slice(0, 4) : 'now';
  const firsts: number[] = [];
  sky.stars.forEach((star, index) => {
    const before = sky.stars[index - 1];
    if (!before || stop(star) !== stop(before)) firsts.push(index);
  });
  return hop(firsts, from, step);
}
