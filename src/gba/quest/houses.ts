import type { Look } from '../people';
import { INK } from '../pix';

/** Paint a rectangle, measured from the house's own top-left corner. */
export type Fill = (
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
) => void;

/** A number that counts up over the roof, or a few words, when you knock. */
export interface Boast {
  count?: number;
  before?: string;
  after?: string;
}

/** Someone who stands outside a house all day. */
export interface Neighbour {
  look: Look;
  x: number;
  y: number;
}

/**
 * One stop on the road. A house is 80 wide and 64 tall: 30 of roof, then 34 of
 * wall with a door in the middle. `idle` runs all the time from the game clock.
 * `knock` runs while its dialog is open, with `age` counting from zero. Both
 * are plain functions of time, so any single frame can be drawn on its own.
 */
export interface House {
  id: string;
  name: string;
  /** Left edge, in tiles. */
  x: number;
  roof: string;
  roofDark: string;
  wall: string;
  /** Columns and a flat roof line instead of a cottage. */
  hall?: boolean;
  boast?: Boast;
  /** Who opens the door. */
  resident?: Look | 'robot';
  neighbours?: Neighbour[];
  build?(fill: Fill): void;
  idle?(fill: Fill, tick: number): void;
  knock?(fill: Fill, age: number): void;
}

export const HOUSE = { w: 80, h: 64, door: { x: 32, y: 42, w: 16, h: 22 } };

/** Frames for a boast to count up, and the pose shown when motion is reduced. */
export const COUNT_FRAMES = 45;
export const SETTLED = 90;

export function boastText(boast: Boast, age: number): string {
  const { count, before = '', after = '' } = boast;
  if (count === undefined) return before + after;
  const done = Math.min(1, age / COUNT_FRAMES);
  const eased = 1 - (1 - done) ** 3;
  return `${before}${Math.round(count * eased).toLocaleString('en-US')}${after}`;
}

const HEART = [
  [1, 0, 2, 1],
  [4, 0, 2, 1],
  [0, 1, 7, 2],
  [1, 3, 5, 1],
  [2, 4, 3, 1],
  [3, 5, 1, 1],
] as const;

export function heart(fill: Fill, x: number, y: number, color: string): void {
  for (const [dx, dy, w, h] of HEART) fill(color, x + dx, y + dy, w, h);
}

function hearts(fill: Fill, age: number, colors: string[]): void {
  for (let i = 0; i < 5; i++) {
    const life = age - i * 14;
    if (life < 0) continue;
    const rise = life % 80;
    heart(
      fill,
      10 + i * 14 + Math.sin((rise + i * 20) / 9) * 3,
      34 - rise * 0.6,
      colors[i % colors.length]!,
    );
  }
}

/** A five-pixel sparkle that opens and closes. */
function spark(
  fill: Fill,
  x: number,
  y: number,
  age: number,
  color = '#fff6c8',
): void {
  const beat = age % 40;
  if (age < 0 || beat > 20) return;
  const arm = beat > 5 && beat < 15 ? 2 : 1;
  fill(color, x - arm, y, arm * 2 + 1, 1);
  fill(color, x, y - arm, 1, arm * 2 + 1);
}

/** A sprout that grows to `size` pixels and then flowers. */
function sprout(
  fill: Fill,
  x: number,
  base: number,
  size: number,
  petal: string,
): void {
  const height = Math.max(0, Math.floor(size));
  if (!height) return;
  fill('#2f8f3f', x, base - height, 1, height);
  if (height > 3) fill('#5cc46a', x - 2, base - 3, 2, 1);
  if (height > 5) fill('#5cc46a', x + 1, base - 5, 2, 1);
  if (height > 8) {
    fill(petal, x - 1, base - height - 1, 3, 3);
    fill('#ffc93c', x, base - height, 1, 1);
  }
}

const GRADUATE = {
  shirt: '#2f6fde',
  pants: '#2f6fde',
  shoes: '#2b2d42',
  hat: { shape: 'grad', color: '#2b3a8c' },
} as const;

/** One heartbeat, as heights above the line. */
const PULSE = [0, 0, 1, 0, -1, 5, -3, 0, 0, 1, 1, 0];

export const HOUSES: readonly House[] = [
  {
    id: 'home',
    name: 'Home',
    x: 2,
    roof: '#e0763a',
    roofDark: '#b3531f',
    wall: '#fff1d6',
    build(fill) {
      fill(INK, 59, -7, 11, 16);
      fill('#b5563c', 60, -4, 9, 13);
      fill('#d98c70', 60, -6, 9, 2);
      for (let y = -2; y < 8; y += 3) fill('#8f3f2a', 60, y, 9, 1);
      for (const x of [7, 59]) {
        fill('#7a4a21', x, 53, 14, 3);
        for (let i = 0; i < 4; i++)
          fill(['#ff8fb1', '#ffc93c'][i % 2]!, x + 1 + i * 3, 51, 2, 2);
      }
    },
    idle(fill, tick) {
      for (let i = 0; i < 3; i++) {
        const age = (tick / 2 + i * 22) % 66;
        const size = age < 22 ? 2 : age < 44 ? 4 : 3;
        fill(
          age < 33 ? '#e9ecf2' : '#c9cfdd',
          63 + Math.sin((age + i * 9) / 9) * 3,
          -10 - age / 4,
          size,
          size,
        );
      }
    },
    knock: (fill, age) => hearts(fill, age, ['#ff5e7a', '#ff9cb0']),
  },
  {
    id: 'ku',
    name: 'KU',
    x: 8,
    roof: '#2f6fde',
    roofDark: '#1f4fa8',
    wall: '#f4e3c4',
    boast: { before: 'First business' },
    resident: {
      hair: '#c98a3a',
      skin: '#f6cfa6',
      shirt: '#2f6fde',
      pants: '#4a5a7a',
      shoes: '#e04b3a',
      pack: '#e04b3a',
      long: true,
    },
    build(fill) {
      fill('#d8d8e4', 39, -14, 2, 18);
      fill('#ffc93c', 39, -15, 2, 1);
      fill(INK, 31, 10, 18, 18);
      fill('#fff6e0', 32, 11, 16, 16);
      for (const [x, y] of [
        [39, 12],
        [39, 24],
        [33, 18],
        [45, 18],
      ] as const)
        fill('#9a7b4a', x, y, 2, 2);
    },
    idle(fill, tick) {
      for (let i = 0; i < 14; i++) {
        const wave = Math.round(Math.sin(tick / 9 - i / 2.4) * 1.2);
        fill('#e04b3a', 41 + i, -13 + wave, 1, 4);
        fill('#ffffff', 41 + i, -9 + wave, 1, 1);
        fill('#2f6fde', 41 + i, -8 + wave, 1, 3);
      }
      const hand = Math.floor(tick / 60) % 4;
      fill(INK, 40, 14, 1, 6);
      if (hand === 0) fill('#e04b3a', 40, 15, 1, 5);
      if (hand === 1) fill('#e04b3a', 40, 19, 5, 1);
      if (hand === 2) fill('#e04b3a', 40, 19, 1, 5);
      if (hand === 3) fill('#e04b3a', 35, 19, 6, 1);
    },
    // Tags of code float out of the windows.
    knock(fill, age) {
      for (let i = 0; i < 6; i++) {
        const life = age - i * 12;
        if (life < 0) continue;
        const rise = life % 84;
        const x = (i % 2 ? 60 : 8) + Math.sin((rise + i * 17) / 10) * 5;
        const y = 40 - rise * 0.7;
        const color = ['#3ddc97', '#ffffff', '#ffc93c'][i % 3]!;
        fill(INK, x - 2, y - 2, 15, 9);
        fill(color, x + 2, y, 1, 1);
        fill(color, x + 1, y + 1, 1, 1);
        fill(color, x, y + 2, 1, 1);
        fill(color, x + 1, y + 3, 1, 1);
        fill(color, x + 2, y + 4, 1, 1);
        fill(color, x + 6, y, 1, 2);
        fill(color, x + 5, y + 2, 1, 1);
        fill(color, x + 4, y + 3, 1, 2);
        fill(color, x + 8, y, 1, 1);
        fill(color, x + 9, y + 1, 1, 1);
        fill(color, x + 10, y + 2, 1, 1);
        fill(color, x + 9, y + 3, 1, 1);
        fill(color, x + 8, y + 4, 1, 1);
      }
    },
  },
  {
    id: 'graduation',
    name: 'Graduation',
    x: 14,
    roof: '#e9e4f5',
    roofDark: '#b9b2d3',
    wall: '#fbf8ff',
    hall: true,
    boast: { before: 'Level up!' },
    neighbours: [
      {
        look: { ...GRADUATE, hair: '#8a3b1f', skin: '#f6cfa6', long: true },
        x: 4,
        y: 41,
      },
      { look: { ...GRADUATE, hair: '#2b2d42', skin: '#a86b45' }, x: 60, y: 41 },
    ],
    idle(fill, tick) {
      for (let i = 0; i < 9; i++) {
        const sag = Math.round(Math.sin((i / 8) * Math.PI) * 4);
        const sway = Math.round(Math.sin(tick / 22 + i));
        const color = ['#2f6fde', '#e04b3a', '#ffc93c'][i % 3]!;
        fill(INK, 4 + i * 8, 20 + sag, 8, 1);
        fill(color, 5 + i * 8, 21 + sag, 6, 2);
        fill(color, 6 + i * 8 + sway * 0.5, 23 + sag, 4, 2);
        fill(color, 7 + i * 8 + sway, 25 + sag, 2, 1);
      }
    },
    // Hats go up; confetti comes down.
    knock(fill, age) {
      for (let i = 0; i < 26; i++) {
        const fall = age * 0.8 - (i % 7) * 7;
        if (fall < 0) continue;
        fill(
          ['#2f6fde', '#e04b3a', '#ffc93c', '#3ddc97'][i % 4]!,
          2 + ((i * 31) % 76) + Math.sin((age + i * 11) / 8) * 2,
          -14 + (fall % 72),
          i % 2 ? 2 : 1,
          i % 2 ? 1 : 2,
        );
      }
      for (let i = 0; i < 5; i++) {
        const life = age - i * 5;
        if (life < 0) continue;
        const t = (life % 90) / 90;
        const x = 6 + i * 15 + Math.sin(t * 6 + i) * 3;
        const y = 40 - Math.sin(t * Math.PI) * (46 + (i % 3) * 6);
        fill(INK, x - 1, y, 13, 3);
        fill('#2b3a8c', x, y + 1, 11, 1);
        fill(INK, x + 2, y + 3, 7, 3);
        fill('#2b3a8c', x + 3, y + 3, 5, 2);
        fill('#ffc93c', x + 10, y + 1, 1, 5);
      }
    },
  },
  {
    id: 'cerner',
    name: 'Cerner',
    x: 20,
    roof: '#3aa6b9',
    roofDark: '#22788a',
    wall: '#eef3f6',
    boast: { count: 50, after: '+ apps' },
    resident: {
      hair: '#3b2417',
      skin: '#d9a171',
      shirt: '#5fc7d6',
      pants: '#5fc7d6',
      shoes: '#ffffff',
      long: true,
    },
    build(fill) {
      fill(INK, 11, 6, 58, 18);
      fill('#0f2f2a', 12, 7, 56, 16);
      for (let x = 19; x < 68; x += 8) fill('#1a463e', x, 7, 1, 16);
      fill('#1a463e', 12, 15, 56, 1);
    },
    idle(fill, tick) {
      const head = Math.floor(tick / 2) % 70;
      for (let i = 0; i < 44; i++) {
        const x = head - i;
        if (x < 0 || x >= 56) continue;
        const now = PULSE[Math.floor(x / 2) % PULSE.length]!;
        const next = PULSE[Math.floor((x + 1) / 2) % PULSE.length]!;
        const top = Math.max(now, next);
        fill(
          i < 3 ? '#eafff4' : i < 24 ? '#3ddc97' : '#1f8a5f',
          12 + x,
          15 - top,
          1,
          1 + Math.abs(now - next),
        );
      }
    },
    // A row of patient apps pops up from behind the roof.
    knock(fill, age) {
      for (let i = 0; i < 7; i++) {
        const life = age - i * 6;
        if (life < 0) continue;
        const up = Math.min(1, life / 12);
        const bob = life > 12 ? Math.round(Math.sin(life / 8 + i)) : 0;
        const x = 3 + i * 11;
        const y = 4 - up * 17 + bob;
        const h = Math.min(14, 4 - y);
        if (h <= 2) continue;
        fill(INK, x, y, 9, h);
        fill('#f7fbff', x + 1, y + 1, 7, h - 2);
        const color = ['#ff5e5b', '#3aa6b9', '#ffc93c', '#3ddc97'][i % 4]!;
        if (h > 6) fill(color, x + 2, y + 2, 5, 4);
        if (h > 10) fill('#9aa7c7', x + 2, y + 8, 5, 1);
      }
    },
  },
  {
    id: 'illuminate',
    name: 'Illuminate',
    x: 26,
    roof: '#8b5fd6',
    roofDark: '#6540a8',
    wall: '#f1ecfb',
    boast: { before: 'Lives changed' },
    resident: {
      hair: '#2b2d42',
      skin: '#f0c090',
      shirt: '#ffffff',
      pants: '#5d6a8c',
      shoes: '#2b2d42',
    },
    build(fill) {
      fill(INK, 20, -6, 40, 33);
      fill('#c9cfdd', 21, -5, 38, 31);
      fill('#10233f', 23, -3, 34, 27);
      // Ribs on a light box.
      fill('#7fb4e6', 39, -2, 2, 25);
      for (let i = 0; i < 5; i++) {
        const y = 1 + i * 4;
        const w = [8, 11, 12, 11, 8][i]!;
        fill('#5b8fc4', 39 - w, y, w, 1);
        fill('#5b8fc4', 41, y, w, 1);
        fill('#5b8fc4', 39 - w, y + 1, 1, 2);
        fill('#5b8fc4', 40 + w, y + 1, 1, 2);
      }
    },
    idle(fill, tick) {
      const sweep = Math.abs((Math.floor(tick / 3) % 50) - 25);
      fill('rgba(159,220,245,.3)', 23, -3 + sweep, 34, 2);
      fill('#dff6ff', 23, -2 + sweep, 34, 1);
    },
    // The scan stops, and circles what was missed.
    knock(fill, age) {
      const found = Math.min(1, age / 24);
      const reach = Math.round(12 - found * 7);
      const [x, y] = [48, 11];
      fill('#ffc93c', x - 1, y - 1, 3, 3);
      if (age < 24 || Math.floor(age / 10) % 4) {
        const red = '#ff5e5b';
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) {
            fill(red, x + sx * reach - (sx > 0 ? 2 : 0), y + sy * reach, 3, 1);
            fill(red, x + sx * reach, y + sy * reach - (sy > 0 ? 2 : 0), 1, 3);
          }
      }
      if (age > 30)
        for (let i = 0; i < 4; i++) {
          const rise = (age - 30 + i * 18) % 72;
          const px = [6, 14, 64, 72][i]!;
          fill('#3ddc97', px - 2, 34 - rise * 0.6, 5, 1);
          fill('#3ddc97', px, 32 - rise * 0.6, 1, 5);
        }
    },
  },
  {
    id: 'realwork',
    name: 'RealWork',
    x: 32,
    roof: '#d94a4a',
    roofDark: '#a82f2f',
    wall: '#fbeeee',
    boast: { count: 102, before: '$', after: 'k record' },
    resident: {
      hair: '#2b2d42',
      skin: '#a86b45',
      shirt: '#f28c28',
      pants: '#3b4a6b',
      shoes: '#7a4a21',
      hat: { shape: 'hard', color: '#ffc93c' },
    },
    build(fill) {
      // A ladder up to the roof, and the phone the voice agent answers.
      for (const x of [62, 69]) fill('#e8b04a', x, 0, 2, 40);
      for (let y = 3; y < 40; y += 5) fill('#c98a2a', 64, y, 5, 1);
      fill(INK, 13, 1, 15, 25);
      fill('#2b2d42', 14, 2, 13, 23);
      fill('#dff6ff', 15, 4, 11, 17);
      fill('#5d6485', 19, 22, 3, 2);
    },
    idle(fill, tick) {
      const ringing = tick % 120 < 60;
      // A handset: a bar with an ear and a mouth.
      fill('#1f9a63', 16, 9, 9, 2);
      fill('#1f9a63', 16, 11, 3, 3);
      fill('#1f9a63', 22, 11, 3, 3);
      if (ringing && Math.floor(tick / 8) % 2)
        for (const x of [9, 30]) {
          fill('#fff6c8', x, 8, 2, 8);
          fill('#fff6c8', x + (x < 20 ? -3 : 3), 6, 1, 12);
        }
    },
    // Five-star reviews light up, and coins pop out of the chimney side.
    knock(fill, age) {
      for (let i = 0; i < 5; i++) {
        const life = age - 8 - i * 9;
        const x = 16 + i * 10;
        const y = -8 - (life > 0 && life < 8 ? 2 : 0);
        const color = life > 0 ? '#ffc93c' : '#6b2b2b';
        fill(INK, x - 1, y - 1, 9, 9);
        fill(color, x + 3, y, 1, 2);
        fill(color, x, y + 2, 7, 1);
        fill(color, x + 1, y + 3, 5, 1);
        fill(color, x + 1, y + 4, 5, 1);
        fill(color, x + 1, y + 5, 2, 1);
        fill(color, x + 4, y + 5, 2, 1);
      }
      for (let i = 0; i < 6; i++) {
        const life = age - 20 - i * 9;
        if (life < 0) continue;
        const t = (life % 60) / 60;
        const dir = i % 2 ? 1 : -1;
        const x = 38 + dir * (6 + i * 5) * t;
        const y = 38 - Math.sin(t * Math.PI) * 26 + t * 14;
        const wide = Math.floor(life / 5) % 2 ? 4 : 2;
        fill('#8a5a10', x - wide / 2 - 1, y - 1, wide + 2, 6);
        fill('#ffc93c', x - wide / 2, y, wide, 4);
      }
    },
  },
  {
    id: 'baby',
    name: 'Baby girl',
    x: 38,
    roof: '#ff9cc2',
    roofDark: '#d96a98',
    wall: '#fff5f9',
    boast: { before: 'New player!' },
    build(fill) {
      for (let i = 0; i < 2; i++) {
        fill('#e0518a', 34 + i * 7, 9, 5, 2);
        fill('#e0518a', 33 + i * 7, 11, 7, 3);
      }
      fill('#e0518a', 34, 14, 12, 2);
      fill('#e0518a', 36, 16, 8, 2);
      fill('#e0518a', 38, 18, 4, 2);
      fill('#ffffff', 35, 10, 2, 2);
    },
    idle(fill, tick) {
      for (const [x, color, phase] of [
        [3, '#ff6fa5', 0],
        [9, '#ffd1e3', 2],
        [68, '#ffd1e3', 1],
        [74, '#ff6fa5', 3],
      ] as const) {
        const y = 32 + Math.round(Math.sin(tick / 26 + phase) * 2);
        fill('#9a7b8c', x, y + 8, 1, 58 - y);
        fill(INK, x - 3, y, 7, 8);
        fill(INK, x - 2, y - 1, 5, 10);
        fill(color, x - 2, y, 5, 8);
        fill('#ffffff', x - 1, y + 1, 1, 2);
      }
    },
    knock(fill, age) {
      if (age > 50) hearts(fill, age - 50, ['#ff6fa5', '#ffffff', '#ffb3d1']);
    },
  },
  {
    id: 'groundwork',
    name: 'Groundwork',
    x: 44,
    roof: '#6b5a4a',
    roofDark: '#4a3d31',
    wall: '#f3ece4',
    boast: { before: 'Founder' },
    resident: {
      hair: '#b5623a',
      skin: '#f6cfa6',
      shirt: '#5c8a4a',
      pants: '#7a5a3a',
      shoes: '#4a3d31',
      hat: { shape: 'hard', color: '#e8dcc8' },
    },
    build(fill) {
      fill(INK, 6, 25, 68, 6);
      fill('#7a4a21', 7, 26, 66, 5);
      fill('#4a2c14', 7, 26, 66, 2);
    },
    idle(fill, tick) {
      // A gear turning on the roof: teeth square on, then at the corners.
      const [x, y] = [40, 10];
      const turn = Math.floor(tick / 16) % 2;
      const metal = '#e0b050';
      if (turn) {
        fill(metal, x - 2, y - 9, 4, 18);
        fill(metal, x - 9, y - 2, 18, 4);
      } else
        for (const sx of [-7, 3])
          for (const sy of [-7, 3]) fill(metal, x + sx, y + sy, 4, 4);
      fill(metal, x - 5, y - 6, 10, 12);
      fill(metal, x - 6, y - 5, 12, 10);
      fill('#4a3d31', x - 2, y - 2, 4, 4);
      for (let i = 0; i < 6; i++)
        sprout(fill, 11 + i * 12, 26, 4 + ((i * 5) % 3), '#ffffff');
    },
    knock(fill, age) {
      for (let i = 0; i < 6; i++) {
        const grow = Math.max(0, age - i * 7);
        sprout(
          fill,
          11 + i * 12,
          26,
          Math.min(13 + (i % 3) * 3, 5 + grow / 3),
          ['#ff8fb1', '#ffffff', '#ffc93c'][i % 3]!,
        );
      }
      for (let i = 0; i < 4; i++)
        spark(fill, 8 + i * 21, 2 + (i % 2) * 8, age - 30 - i * 9);
    },
  },
  {
    id: 'limelight',
    name: 'Limelight',
    x: 50,
    roof: '#9bd13c',
    roofDark: '#6f9c1e',
    wall: '#f6fbe9',
    boast: { before: 'Now playing' },
    resident: 'robot',
    build(fill) {
      // A theatre marquee, and a spotlight at each corner of the roof.
      fill(INK, 7, 5, 66, 21);
      fill('#2c3a12', 9, 7, 62, 17);
      for (const x of [2, 72]) {
        fill(INK, x, -5, 7, 6);
        fill('#5d6485', x + 1, -4, 5, 4);
      }
    },
    idle(fill, tick) {
      const lit = Math.floor(tick / 10) % 3;
      const bulb = (x: number, y: number, i: number) =>
        fill(i % 3 === lit ? '#fffbd0' : '#d8a52a', x, y, 2, 2);
      for (let i = 0; i < 16; i++) {
        bulb(8 + i * 4, 5, i);
        bulb(8 + i * 4, 24, i + 1);
      }
      for (let i = 0; i < 4; i++) {
        bulb(8, 9 + i * 4, i);
        bulb(70, 9 + i * 4, i);
      }
      // An agent's cursor, thinking.
      const dots = Math.floor(tick / 20) % 4;
      for (let i = 0; i < 3; i++)
        fill(i < dots ? '#c8f04a' : '#4d6420', 31 + i * 7, 13, 4, 4);
    },
    knock(fill, age) {
      for (const [x, dir] of [
        [5, -1],
        [75, 1],
      ] as const) {
        const lean = (0.35 + Math.sin(age / 18) * 0.35) * dir;
        for (let i = 0; i < 26; i++) {
          const w = 3 + i * 0.5;
          fill('rgba(232,255,150,.62)', x + lean * i * 2 - w / 2, -6 - i, w, 1);
        }
      }
      for (let i = 0; i < 6; i++)
        spark(
          fill,
          [4, 18, 29, 52, 63, 76][i]!,
          [44, 32, 52, 50, 33, 46][i]!,
          age - i * 7,
          '#b5e63a',
        );
    },
  },
];
