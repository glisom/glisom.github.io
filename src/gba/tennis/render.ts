/*
 * Drawing for Grant Slam Tennis. Everything is filled rectangles on whole
 * pixels, so the picture stays as crisp as the rest of the console's screen
 * however the camera moves.
 */

import { INK } from '../art';
import {
  COURT,
  VIEW,
  depthOfRow,
  netHeight,
  project,
  type Spot,
} from './world';

type G = CanvasRenderingContext2D;

const TONE = {
  court: '#2f6fde',
  courtFar: '#2a64cf',
  apron: ['#2f9c66', '#2b915e'],
  beyond: '#141a45',
  line: '#ffffff',
  wall: '#1a2466',
  wallTop: '#4354c4',
  stand: '#0f1236',
  ball: '#d7f037',
  ballShine: '#f6ffb8',
  shade: 'rgba(16, 14, 44, 0.32)',
  strings: '#fff6c8',
};

const CROWD = [
  '#e04b3a',
  '#ffc93c',
  '#f4f1de',
  '#4cc9f0',
  '#f28c28',
  '#c77dff',
];
const FACES = ['#f2c9a0', '#e2b08a', '#c98d5e', '#8d5a3b'];

/** Capital letters for the wall, five pixels wide and seven tall. */
const GLYPHS: Record<string, string[]> = {
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
};

/** The backdrop is wider than the screen so it can slide as the camera pans. */
const MARGIN = 60;

function wallRows(): { top: number; bottom: number; scale: number } {
  const foot = project(0, 0, COURT.wall);
  const head = project(0, COURT.wallHeight, COURT.wall);
  return {
    top: Math.round(head.sy),
    bottom: Math.round(foot.sy),
    scale: foot.scale,
  };
}

function write(g: G, text: string, x: number, y: number): number {
  for (const letter of text) {
    const glyph = GLYPHS[letter];
    if (glyph)
      glyph.forEach((row, j) =>
        [...row].forEach((dot, i) => {
          if (dot === '#') g.fillRect(x + i, y + j, 1, 1);
        }),
      );
    x += glyph ? 6 : 4;
  }
  return x;
}

/** The stands and the back wall, drawn once. */
export function makeBackdrop(): HTMLCanvasElement {
  const { top, bottom } = wallRows();
  const canvas = document.createElement('canvas');
  canvas.width = 240 + MARGIN * 2;
  canvas.height = bottom;
  const g = canvas.getContext('2d')!;
  g.fillStyle = TONE.stand;
  g.fillRect(0, 0, canvas.width, top);

  // The same crowd every time: a fixed seed keeps the seats from reshuffling.
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = top - 7, row = 0; y > -6; y -= 6, row++)
    for (let x = (row % 2) * 3 - 1; x < canvas.width; x += 6) {
      const shirt = CROWD[Math.floor(random() * CROWD.length)]!;
      const face = FACES[Math.floor(random() * FACES.length)]!;
      if (random() < 0.1) continue;
      g.fillStyle = shirt;
      g.fillRect(x, y + 3, 4, 3);
      g.fillStyle = face;
      g.fillRect(x + 1, y, 2, 3);
    }

  g.fillStyle = TONE.wall;
  g.fillRect(0, top, canvas.width, bottom - top);
  g.fillStyle = TONE.wallTop;
  g.fillRect(0, top, canvas.width, 2);
  const baseline = top + Math.round((bottom - top - 7) / 2) + 1;
  for (let x = canvas.width / 2 - 29 - 240; x < canvas.width; x += 120) {
    g.fillStyle = TONE.ball;
    const end = write(g, 'GRANT SLAM', x, baseline);
    // A ball between each repeat of the name.
    g.fillRect(end + 27, baseline + 1, 3, 5);
    g.fillRect(end + 26, baseline + 2, 5, 3);
  }
  return canvas;
}

/**
 * The stands, wall and court. `cheer` lifts the crowd a pixel, which is all
 * it takes to make them look like they are on their feet.
 */
export function paintCourt(
  g: G,
  backdrop: HTMLCanvasElement,
  pan: number,
  cheer = false,
): void {
  const wall = wallRows();
  const slide = Math.round(-MARGIN - pan * wall.scale);
  g.drawImage(backdrop, slide, 0);
  if (cheer)
    g.drawImage(
      backdrop,
      0,
      1,
      backdrop.width,
      wall.top - 1,
      slide,
      0,
      backdrop.width,
      wall.top - 1,
    );

  for (let row = wall.bottom; row < 160; row++) {
    const z = depthOfRow(row + 0.5);
    const scale = VIEW.focal / (z + VIEW.back);
    const at = (x: number) => Math.round(VIEW.centre + (x - pan) * scale);
    g.fillStyle = TONE.beyond;
    g.fillRect(0, row, 240, 1);
    const left = at(-COURT.apronWidth);
    // Bands across the surround shrink with distance, which sells the depth.
    g.fillStyle = TONE.apron[Math.floor((z + 60) / 2.6) & 1]!;
    g.fillRect(left, row, at(COURT.apronWidth) - left, 1);
    if (Math.abs(z) > COURT.length) continue;

    const near = at(-COURT.width);
    const far = at(COURT.width);
    g.fillStyle = z > 0 ? TONE.courtFar : TONE.court;
    g.fillRect(near, row, far - near + 1, 1);
    const thick = scale > 16 ? 2 : 1;
    g.fillStyle = TONE.line;
    g.fillRect(near, row, thick, 1);
    g.fillRect(far - thick + 1, row, thick, 1);
    if (Math.abs(z) <= COURT.service) g.fillRect(at(0), row, 1, 1);
  }

  g.fillStyle = TONE.line;
  for (const z of [
    COURT.length,
    COURT.service,
    -COURT.service,
    -COURT.length,
  ]) {
    const left = project(-COURT.width, 0, z, pan);
    const right = project(COURT.width, 0, z, pan);
    const thick = left.scale > 16 ? 2 : 1;
    // Lines sit inside the court, so the near baseline grows away from you.
    const row = Math.floor(left.sy) - (z < 0 ? thick - 1 : 0);
    const from = Math.round(left.sx);
    g.fillRect(from, row, Math.round(right.sx) - from + 1, thick);
    if (Math.abs(z) === COURT.length) {
      const mark = Math.round(project(0, 0, z, pan).sx);
      g.fillRect(mark, row + (z < 0 ? -2 : 1), 1, 2);
    }
  }
}

/** The net, drawn between the far court and the near one. `shake` ripples it. */
export function paintNet(g: G, pan: number, shake = 0): void {
  const left = project(-COURT.post, 0, 0, pan);
  const from = Math.round(left.sx);
  const to = Math.round(project(COURT.post, 0, 0, pan).sx);
  const base = Math.round(left.sy);
  const tape = (sx: number) => {
    const x = pan + (sx - VIEW.centre) / left.scale;
    const ripple = shake ? Math.round(Math.sin(sx / 5 + shake) * 1.2) : 0;
    return base - Math.round(netHeight(x) * left.scale) + ripple;
  };

  g.fillStyle = 'rgba(16, 14, 44, 0.3)';
  g.fillRect(from, base, to - from + 1, 2);
  // Columns with the same height are drawn as one block.
  for (let start = from; start <= to;) {
    const top = tape(start);
    let end = start + 1;
    while (end <= to && tape(end) === top) end++;
    g.fillStyle = 'rgba(16, 14, 44, 0.42)';
    g.fillRect(start, top + 2, end - start, base - top - 2);
    g.fillStyle = '#ffffff';
    g.fillRect(start, top, end - start, 2);
    start = end;
  }
  g.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let sx = from + 3; sx < to; sx += 4)
    g.fillRect(sx, tape(sx) + 2, 1, base - tape(sx) - 2);
  for (let row = base - 3; row > tape(from) + 2; row -= 4)
    g.fillRect(from, row, to - from + 1, 1);

  const strap = Math.round(project(0, 0, 0, pan).sx);
  g.fillStyle = '#ffffff';
  g.fillRect(strap, tape(strap), 1, base - tape(strap));
  const post = Math.round(1.2 * left.scale);
  g.fillStyle = INK;
  g.fillRect(from - 2, base - post, 3, post + 1);
  g.fillRect(to, base - post, 3, post + 1);
}

export interface Look {
  skin: string;
  hair: string;
  shirt: string;
  trim: string;
  shorts: string;
  racket: string;
  /** A headband, for players who wear one. */
  band?: string;
}

export interface Pose {
  /** True when the player has their back to the camera. */
  away: boolean;
  /** 0 to 1 through a running stride; -1 when standing. */
  stride: number;
  /** Which side of the body the racket is on. */
  hand: 1 | -1;
  /** Racket angle on screen in degrees: 0 points right, 90 straight up. */
  racket: number;
  /** The free arm is raised, as in a ball toss. */
  reach: boolean;
  /** Pixels off the ground, for a hop. */
  hop: number;
}

type Part = [x: number, y: number, w: number, h: number, color: string];

/**
 * A player, built from blocks and sized by how far away they are. Every
 * block is first drawn a pixel bigger in ink, then in colour, which leaves a
 * one-pixel outline round the whole figure like a hand-drawn sprite has.
 */
export function paintPlayer(
  g: G,
  x: number,
  z: number,
  pan: number,
  look: Look,
  pose: Pose,
): void {
  const feet = project(x, 0, z, pan);
  // The figure is 20 units tall; a unit is about two pixels up close.
  const u = (feet.scale * 1.75) / 20;
  const cx = Math.round(feet.sx);
  const ground = Math.round(feet.sy);
  const fy = ground - pose.hop;
  const parts: Part[] = [];

  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    const left = cx + Math.round(Math.min(x0, x1) * u);
    const right = cx + Math.round(Math.max(x0, x1) * u);
    const top = fy - Math.round(y1 * u);
    const bottom = fy - Math.round(y0 * u);
    parts.push([
      left,
      top,
      Math.max(1, right - left),
      Math.max(1, bottom - top),
      c,
    ]);
  };
  const disc = (px: number, py: number, r: number, c: string) => {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      parts.push([px - half, py + dy, half * 2 + 1, 1, c]);
    }
  };
  const stroke = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    w: number,
    c: string,
  ) => {
    const steps = Math.max(
      1,
      Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))),
    );
    const half = Math.floor(w / 2);
    for (let i = 0; i <= steps; i++)
      parts.push([
        Math.round(x0 + ((x1 - x0) * i) / steps) - half,
        Math.round(y0 + ((y1 - y0) * i) / steps) - half,
        w,
        w,
        c,
      ]);
  };

  const reach = Math.round(4.6 * u);
  g.fillStyle = TONE.shade;
  g.fillRect(
    cx - reach,
    ground - 1,
    reach * 2,
    Math.max(2, Math.round(1.5 * u)),
  );

  // Legs: one foot lifts on each half of the stride.
  const swing = pose.stride < 0 ? 0 : Math.sin(pose.stride * Math.PI * 2);
  for (const side of [-1, 1]) {
    const lift = Math.max(0, swing * side) * 1.7;
    box(side * 0.5, lift + 1, side * 3.1, 4.6, look.skin);
    box(side * 0.3, lift, side * 3.4, lift + 1.4, '#ffffff');
  }
  box(-3.7, 4.1, 3.7, 6.5, look.shorts);
  box(-4.2, 6.2, 4.2, 11.4, look.shirt);
  box(-4.2, 6.2, 4.2, 7.2, look.trim);

  // The free arm hangs, or goes up with the ball.
  const free = -pose.hand;
  if (pose.reach) box(free * 3.8, 9.6, free * 5.8, 15.2, look.skin);
  else {
    box(free * 4.2, 6.8, free * 5.9, 10.2, look.skin);
    box(free * 4.2, 9.4, free * 5.9, 11.2, look.shirt);
  }

  box(-4.2, 10.8, 4.2, 12, look.skin);
  box(-5, 12, 5, 19, pose.away ? look.hair : look.skin);
  box(-4, 19, 4, 20, look.hair);
  if (pose.away) box(-4.4, 11, 4.4, 13, look.skin);
  else {
    box(-5, 16, 5, 19, look.hair);
    box(-5, 13.6, -3.9, 16, look.hair);
    box(3.9, 13.6, 5, 16, look.hair);
    box(-2.9, 13.1, -1.6, 15, INK);
    box(1.6, 13.1, 2.9, 15, INK);
  }
  if (look.band) box(-5, 15.5, 5, 16.8, look.band);

  // Racket arm, grip and head, all along one angle from the shoulder.
  const angle = (pose.racket * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dy = -Math.sin(angle);
  const sx = cx + pose.hand * 4.3 * u;
  const sy = fy - 10 * u;
  const along = (d: number): [number, number] => [
    sx + dx * d * u,
    sy + dy * d * u,
  ];
  const hand = along(3.4);
  const throat = along(5.8);
  const head = along(8.7);
  stroke(sx, sy, hand[0], hand[1], Math.max(2, Math.round(1.8 * u)), look.skin);
  stroke(
    hand[0],
    hand[1],
    throat[0],
    throat[1],
    Math.max(1, Math.round(0.9 * u)),
    INK,
  );
  const rim = Math.max(2, Math.round(2.9 * u));
  disc(Math.round(head[0]), Math.round(head[1]), rim, look.racket);
  disc(Math.round(head[0]), Math.round(head[1]), rim - 1, TONE.strings);

  g.fillStyle = INK;
  for (const [px, py, w, h] of parts) g.fillRect(px - 1, py - 1, w + 2, h + 2);
  for (const [px, py, w, h, color] of parts) {
    g.fillStyle = color;
    g.fillRect(px, py, w, h);
  }
}

function blob(g: G, cx: number, cy: number, r: number): void {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
    g.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

/** The ball, which gets smaller as it travels away. */
export function paintBall(
  g: G,
  ball: { x: number; y: number; z: number },
  pan: number,
): void {
  const at = project(ball.x, ball.y + 0.1, ball.z, pan);
  const r = Math.max(1, Math.round(at.scale * 0.105));
  const cx = Math.round(at.sx);
  const cy = Math.round(at.sy);
  g.fillStyle = INK;
  blob(g, cx, cy, r + 1);
  g.fillStyle = TONE.ball;
  blob(g, cx, cy, r);
  g.fillStyle = TONE.ballShine;
  g.fillRect(cx - (r > 1 ? 1 : 0), cy - (r > 1 ? 1 : 0), 1, 1);
}

/** The ball's shadow on the ground, which is how you read its height. */
export function paintShadow(g: G, spot: Spot, pan: number): void {
  const at = project(spot.x, 0, spot.z, pan);
  const r = Math.max(1, Math.round(at.scale * 0.105));
  g.fillStyle = TONE.shade;
  g.fillRect(Math.round(at.sx) - r - 1, Math.round(at.sy) - 1, r * 2 + 3, 2);
  g.fillRect(Math.round(at.sx) - r, Math.round(at.sy) - 2, r * 2 + 1, 4);
}

/** A ring on the ground. `grow` from 0 to 1 widens it, as dust from a bounce. */
export function paintRing(
  g: G,
  spot: Spot,
  pan: number,
  color: string,
  grow = 0,
): void {
  const at = project(spot.x, 0, spot.z, pan);
  const w = Math.round(at.scale * (0.28 + grow * 0.3));
  const h = Math.max(1, Math.round(w / 3));
  const cx = Math.round(at.sx);
  const cy = Math.round(at.sy);
  g.fillStyle = color;
  g.fillRect(cx - w + 1, cy - h, w * 2 - 1, 1);
  g.fillRect(cx - w + 1, cy + h, w * 2 - 1, 1);
  g.fillRect(cx - w, cy - h + 1, 1, h * 2 - 1);
  g.fillRect(cx + w, cy - h + 1, 1, h * 2 - 1);
}
