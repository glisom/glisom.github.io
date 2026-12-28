import type { CartId } from '../../data/carts';
import { hero, mailbox, signpost, tree, type HeroPalette } from '../art';
import { h } from '../dom';
import type { Button, Cart, CartContext } from '../types';

const T = 16;
const W = 45;
const H = 18;
const VIEW_W = 240;
const VIEW_H = 160;
const ROAD_Y = 6;

type Facing = 'up' | 'down' | 'left' | 'right';
const DELTA: Record<Facing, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

interface Spot {
  id: string;
  /** Short pages; the box holds about three lines. */
  pages: string[];
  /** Offer to switch cartridges after the last page. */
  offer?: { cart: CartId; question: string };
  /** The welcome sign explains the controls and is not a fact to collect. */
  uncounted?: boolean;
}

interface Building {
  id: string;
  name: string;
  x: number;
  roof: string;
  roofDark: string;
  wall: string;
}

const BUILDINGS: Building[] = [
  {
    id: 'home',
    name: 'Home',
    x: 2,
    roof: '#e0763a',
    roofDark: '#b3531f',
    wall: '#fff1d6',
  },
  {
    id: 'ku',
    name: 'KU',
    x: 8,
    roof: '#2f6fde',
    roofDark: '#1f4fa8',
    wall: '#f4e3c4',
  },
  {
    id: 'cerner',
    name: 'Cerner',
    x: 14,
    roof: '#3aa6b9',
    roofDark: '#22788a',
    wall: '#eef3f6',
  },
  {
    id: 'illuminate',
    name: 'Illuminate',
    x: 20,
    roof: '#8b5fd6',
    roofDark: '#6540a8',
    wall: '#f1ecfb',
  },
  {
    id: 'realwork',
    name: 'RealWork',
    x: 26,
    roof: '#d94a4a',
    roofDark: '#a82f2f',
    wall: '#fbeeee',
  },
  {
    id: 'limelight',
    name: 'Limelight',
    x: 32,
    roof: '#9bd13c',
    roofDark: '#6f9c1e',
    wall: '#f6fbe9',
  },
  {
    id: 'groundwork',
    name: 'Groundwork',
    x: 38,
    roof: '#6b5a4a',
    roofDark: '#4a3d31',
    wall: '#f3ece4',
  },
];

const SPOTS: Record<string, Spot> = {
  welcome: {
    id: 'welcome',
    uncounted: true,
    pages: [
      'Kansas City. Grant lives here.',
      'Walk east along the road to follow his career. Press A next to anything to read it.',
      'Hold B to run. Find every fact to finish.',
    ],
  },
  home: {
    id: 'home',
    pages: [
      "Grant's house. He's a dad, which is the main quest.",
      'Everything else on this road is a side quest.',
    ],
  },
  mailbox: {
    id: 'mailbox',
    pages: ['A mailbox. Grant reads what lands in it.'],
    offer: { cart: 'link', question: 'Load Link Cable to get in touch?' },
  },
  ku: {
    id: 'ku',
    pages: [
      'University of Kansas. Grant taught himself to code at 16.',
      'While he studied here, he started a freelancing business with some of his friends.',
    ],
  },
  cerner: {
    id: 'cerner',
    pages: [
      'Cerner. Grant built patient-facing mobile apps here.',
      'He worked with Apple on early HealthKit integrations.',
    ],
  },
  illuminate: {
    id: 'illuminate',
    pages: [
      'Illuminate. Grant was Head of Engineering.',
      'Its clinical AI helped care teams find missed findings in radiology reports.',
    ],
  },
  realwork: {
    id: 'realwork',
    pages: [
      'RealWork. Grant built a mobile platform that reached more than 1,000 customers in its first year.',
      'Then he led the engineering team and an AI voice agent for home-service businesses.',
    ],
  },
  limelight: {
    id: 'limelight',
    pages: [
      'Limelight. This is where Grant works today.',
      "He's the Founding AI Engineer, building agents that handle real customer workflows reliably.",
    ],
  },
  groundwork: {
    id: 'groundwork',
    pages: ['Groundwork AI. Grant runs this one himself.'],
  },
  coach: {
    id: 'coach',
    pages: ['Grant plays tennis. He will not go easy on you.'],
    offer: { cart: 'tennis', question: 'Load Grant Slam Tennis?' },
  },
  fountain: {
    id: 'fountain',
    pages: ['Kansas City, Missouri. City of Fountains, and home base.'],
  },
  local: {
    id: 'local',
    pages: [
      'Lately Grant is writing about AI and building agents at Limelight.',
      'His daily setup is Hermes Agent and Obsidian.',
    ],
  },
  watches: {
    id: 'watches',
    pages: ['Watches. Grant is a watch collector, like all dads in their 30s.'],
  },
  coffee: {
    id: 'coffee',
    pages: ['Coffee. Grant is a coffee snob, like all dads in their 30s.'],
  },
  newsstand: {
    id: 'newsstand',
    pages: ['A newsstand. Grant writes down what he builds and learns.'],
    offer: { cart: 'devlog', question: 'Load Dev Log to read the blog?' },
  },
  cabinet: {
    id: 'cabinet',
    pages: ['An arcade cabinet full of apps Grant made.'],
    offer: { cart: 'arcade', question: 'Load App Arcade?' },
  },
};

const TOTAL = Object.values(SPOTS).filter((spot) => !spot.uncounted).length;

const COACH: HeroPalette = {
  hair: '#2b2d42',
  skin: '#e2b08a',
  shirt: '#ffffff',
  shade: '#c9cfdd',
  pants: '#1d5fa8',
};
const LOCAL: HeroPalette = {
  hair: '#d9a441',
  skin: '#f2c9a0',
  shirt: '#e04b3a',
  shade: '#a82f2f',
  pants: '#3b3f52',
};

/** Deterministic noise so the grass looks the same on every visit. */
function noise(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function createQuest(): Cart {
  let context: CartContext;
  let world: HTMLCanvasElement;
  const solid: boolean[][] = [];
  const spotAt = new Map<string, string>();
  const found = new Set<string>();
  const sprites = new Map<string, HTMLCanvasElement>();
  const key = (x: number, y: number) => `${x},${y}`;

  let tap: Facing | null = null;
  const player = {
    x: 4,
    y: ROAD_Y,
    px: 4 * T,
    py: ROAD_Y * T,
    facing: 'down' as Facing,
    moving: false,
    parity: 0,
  };
  const directions: Facing[] = [];
  let tick = 0;
  let started = false;
  let finished = false;

  // Dialog state.
  let pages: string[] = [];
  let page = 0;
  let typed = 0;
  let offer: Spot['offer'];
  let choosing = false;
  let yes = true;

  let title: HTMLElement;
  let hud: HTMLElement;
  let box: HTMLElement;
  let text: HTMLElement;
  let spoken: HTMLElement;
  let choice: HTMLElement;
  let labels: HTMLElement;

  function block(x: number, y: number, spot?: string): void {
    solid[y]![x] = true;
    if (spot) spotAt.set(key(x, y), spot);
  }

  function buildWorld(): void {
    world = document.createElement('canvas');
    world.width = W * T;
    world.height = H * T;
    const g = world.getContext('2d')!;
    const fill = (
      color: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    for (let y = 0; y < H; y++) solid.push(new Array<boolean>(W).fill(false));

    // Grass, with a few lighter and darker blades per tile.
    fill('#58b368', 0, 0, W * T, H * T);
    for (let y = 0; y < H * T; y += 2)
      for (let x = 0; x < W * T; x += 2) {
        const n = noise(x, y);
        if (n > 0.94) fill('#6fc67c', x, y, 1, 2);
        else if (n < 0.05) fill('#459a57', x, y, 2, 1);
      }

    const paved = (
      color: string,
      speck: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => {
      fill(color, x * T, y * T, w * T, h * T);
      for (let j = y * T; j < (y + h) * T; j += 2)
        for (let i = x * T; i < (x + w) * T; i += 2)
          if (noise(i, j) > 0.93) fill(speck, i, j, 1, 1);
      fill(speck, x * T, y * T, w * T, 1);
      fill(speck, x * T, (y + h) * T - 1, w * T, 1);
    };
    paved('#ead7a4', '#c9b27a', 1, ROAD_Y, W - 2, 2);
    paved('#ead7a4', '#c9b27a', 18, 8, 3, 1);

    // Plaza and fountain.
    fill('#d8d8e4', 16 * T, 9 * T, 7 * T, 6 * T);
    for (let i = 16 * T; i <= 23 * T; i += 8)
      fill('#bfc0d2', i, 9 * T, 1, 6 * T);
    for (let j = 9 * T; j <= 15 * T; j += 8)
      fill('#bfc0d2', 16 * T, j, 7 * T, 1);
    g.fillStyle = '#8f93a8';
    g.beginPath();
    g.arc(19 * T, 12 * T, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4cc9f0';
    g.beginPath();
    g.arc(19 * T, 12 * T, 12, 0, Math.PI * 2);
    g.fill();
    for (const [x, y] of [
      [18, 11],
      [19, 11],
      [18, 12],
      [19, 12],
    ] as const)
      block(x, y, 'fountain');

    // Tennis court with a net down the middle.
    fill('#2f8f5b', 3 * T - 4, 10 * T - 4, 9 * T + 8, 4 * T + 8);
    fill('#2f6fde', 3 * T, 10 * T, 9 * T, 4 * T);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1;
    g.strokeRect(3 * T + 2.5, 10 * T + 2.5, 9 * T - 5, 4 * T - 5);
    fill('#ffffff', 5 * T, 12 * T, 5 * T, 1);
    fill('#ffffff', 5 * T, 10 * T + 3, 1, 4 * T - 6);
    fill('#ffffff', 10 * T, 10 * T + 3, 1, 4 * T - 6);
    fill('#1b1640', 7 * T + 7, 10 * T - 2, 2, 4 * T + 4);
    fill('#ffffff', 7 * T + 7, 10 * T - 2, 2, 2);
    for (let y = 10; y <= 13; y++) block(7, y);

    // Buildings: roof on top, wall and door below, like every town in every RPG.
    for (const building of BUILDINGS) {
      const x = building.x * T;
      const y = 2 * T;
      fill(building.roofDark, x, y, 5 * T, 30);
      fill(building.roof, x + 2, y + 2, 5 * T - 4, 24);
      for (let j = y + 7; j < y + 26; j += 6)
        fill(building.roofDark, x + 2, j, 5 * T - 4, 1);
      fill(building.wall, x + 1, y + 30, 5 * T - 2, 34);
      fill('#1b1640', x, y + 30, 1, 34);
      fill('#1b1640', x + 5 * T - 1, y + 30, 1, 34);
      fill('rgba(27,22,64,.18)', x + 1, y + 30, 5 * T - 2, 3);
      for (const windowX of [x + 8, x + 5 * T - 20]) {
        fill('#1b1640', windowX, y + 40, 12, 12);
        fill('#9fdcf5', windowX + 1, y + 41, 10, 10);
        fill('#ffffff', windowX + 2, y + 42, 3, 3);
        fill('#1b1640', windowX + 6, y + 41, 1, 10);
      }
      fill('#1b1640', x + 2 * T, y + 42, T, 22);
      fill(building.roofDark, x + 2 * T + 1, y + 43, T - 2, 21);
      fill('#ffc93c', x + 2 * T + 11, y + 54, 2, 2);
      for (let i = 0; i < 5; i++)
        for (let j = 2; j <= 5; j++)
          block(
            building.x + i,
            j,
            i === 2 && j === 5 ? building.id : undefined,
          );
    }

    // Trees: a border, a windbreak behind the buildings, and some in the park.
    const treeArt = tree().toCanvas();
    const trees: [number, number][] = [];
    for (let x = 0; x < W; x++) trees.push([x, 0], [x, H - 1]);
    for (let y = 1; y < H - 1; y++) trees.push([0, y], [W - 1, y]);
    for (let x = 1; x < W - 1; x += 2) trees.push([x, 1]);
    trees.push(
      [1, 9],
      [1, 12],
      [1, 15],
      [14, 10],
      [14, 13],
      [24, 9],
      [24, 14],
      [31, 10],
      [36, 13],
      [43, 10],
      [43, 14],
      [5, 15],
      [9, 16],
      [13, 15],
      [20, 16],
      [25, 16],
      [30, 15],
      [35, 16],
      [40, 15],
    );
    for (const [x, y] of trees) {
      if (solid[y]![x]) continue;
      g.drawImage(treeArt, x * T, y * T);
      block(x, y);
    }

    // Flowers are decoration only.
    for (let i = 0; i < 70; i++) {
      const x = 1 + Math.floor(noise(i, 91) * (W - 2));
      const y = 8 + Math.floor(noise(i, 17) * (H - 9));
      if (solid[y]![x] || y === ROAD_Y || y === ROAD_Y + 1) continue;
      const inPlaza = x >= 16 && x <= 22 && y >= 9 && y <= 14;
      const onCourt = x >= 2 && x <= 12 && y >= 9 && y <= 14;
      if (inPlaza || onCourt) continue;
      const color = ['#ffffff', '#ffc93c', '#ff8fb1'][i % 3]!;
      const fx = x * T + 3 + Math.floor(noise(i, 5) * 9);
      const fy = y * T + 3 + Math.floor(noise(i, 7) * 9);
      fill(color, fx, fy - 1, 1, 3);
      fill(color, fx - 1, fy, 3, 1);
      fill('#f28c28', fx, fy, 1, 1);
    }

    // Things to walk up to.
    g.drawImage(signpost().toCanvas(), 5 * T, 8 * T);
    block(5, 8, 'welcome');
    g.drawImage(mailbox().toCanvas(), 7 * T, 5 * T);
    block(7, 5, 'mailbox');

    // Watch stand: one big wristwatch on a post.
    const sx = 27 * T;
    const sy = 11 * T;
    fill('#7a4a21', sx + 6, sy, 4, 13);
    fill('#1b1640', sx + 4, sy + 2, 8, 10);
    fill('#1b1640', sx + 3, sy + 3, 10, 8);
    fill('#e3b23a', sx + 4, sy + 3, 8, 8);
    fill('#f4e3c4', sx + 5, sy + 4, 6, 6);
    fill('#1b1640', sx + 8, sy + 5, 1, 3);
    fill('#1b1640', sx + 9, sy + 7, 1, 1);
    fill('#e3b23a', sx + 13, sy + 6, 1, 2);
    fill('#1b1640', sx + 7, sy + 13, 2, 3);
    block(27, 11, 'watches');

    // Coffee cart with a striped awning.
    const cx = 33 * T;
    const cy = 11 * T;
    for (let i = 0; i < 8; i++)
      fill(i % 2 ? '#ffffff' : '#e04b3a', cx + i * 4, cy, 4, 5);
    fill('#1b1640', cx, cy + 5, 32, 1);
    fill('#7a4a21', cx + 1, cy + 6, 30, 8);
    fill('#ffffff', cx + 13, cy + 7, 6, 5);
    fill('#7a4a21', cx + 14, cy + 6, 4, 1);
    fill('#1b1640', cx + 4, cy + 14, 3, 2);
    fill('#1b1640', cx + 25, cy + 14, 3, 2);
    block(33, 11, 'coffee');
    block(34, 11, 'coffee');

    // Newsstand.
    const nx = 38 * T;
    const ny = 11 * T;
    fill('#2f6fde', nx, ny, 32, 5);
    fill('#1b1640', nx, ny + 5, 32, 1);
    fill('#f4e3c4', nx + 1, ny + 6, 30, 9);
    for (let i = 0; i < 4; i++) {
      fill('#ffffff', nx + 3 + i * 7, ny + 8, 5, 6);
      fill('#9aa7c7', nx + 4 + i * 7, ny + 10, 3, 1);
      fill('#9aa7c7', nx + 4 + i * 7, ny + 12, 3, 1);
    }
    block(38, 11, 'newsstand');
    block(39, 11, 'newsstand');

    // Arcade cabinet; its screen is animated in draw().
    const ax = 41 * T;
    const ay = 11 * T;
    fill('#1b1640', ax + 2, ay, 12, 16);
    fill('#e0398c', ax + 3, ay + 1, 10, 3);
    fill('#e0398c', ax + 3, ay + 10, 10, 5);
    fill('#ffc93c', ax + 5, ay + 11, 2, 2);
    fill('#4cc9f0', ax + 9, ay + 11, 2, 2);
    block(41, 11, 'cabinet');

    block(12, 12, 'coach');
    block(17, 10, 'local');
  }

  function sprite(
    facing: Facing,
    step: 0 | 1 | 2,
    colors?: HeroPalette,
    name = 'grant',
  ): HTMLCanvasElement {
    const id = `${name}:${facing}:${step}`;
    let canvas = sprites.get(id);
    if (!canvas) {
      canvas = hero(facing, step, colors).toCanvas();
      sprites.set(id, canvas);
    }
    return canvas;
  }

  // ----- dialog -----------------------------------------------------------

  function open(spot: Spot): void {
    pages = spot.pages;
    page = 0;
    typed = 0;
    offer = spot.offer;
    choosing = false;
    yes = true;
    box.hidden = false;
    choice.hidden = true;
    spoken.textContent = [...spot.pages, spot.offer?.question ?? ''].join(' ');
    if (!spot.uncounted && !found.has(spot.id)) {
      found.add(spot.id);
      context.sound.play('star');
      hud.textContent = `★ ${found.size}/${TOTAL}`;
      hud.classList.add('is-bumped');
      window.setTimeout(() => hud.classList.remove('is-bumped'), 400);
    }
  }

  function close(): void {
    box.hidden = true;
    pages = [];
    // A dialog that ended on Yes/No must not leave the prompt armed, or Left
    // and Right would keep steering it instead of the character.
    choosing = false;
    choice.hidden = true;
    offer = undefined;
    if (found.size === TOTAL && !finished) {
      finished = true;
      context.sound.play('win');
      pages = [
        'That is every fact in town. You know Grant now.',
        'Thanks for playing. The other cartridges have the rest.',
      ];
      page = 0;
      typed = 0;
      offer = undefined;
      box.hidden = false;
      spoken.textContent = pages.join(' ');
    }
  }

  function advance(): void {
    const current = pages[page] ?? '';
    if (typed < current.length) {
      typed = current.length;
      return;
    }
    if (choosing) {
      context.sound.play('select');
      if (yes && offer) return context.swap(offer.cart);
      return close();
    }
    if (page < pages.length - 1) {
      page++;
      typed = 0;
      context.sound.play('move');
      return;
    }
    if (offer) {
      choosing = true;
      pages = [offer.question];
      page = 0;
      typed = 0;
      choice.hidden = false;
      paintChoice();
      return;
    }
    context.sound.play('back');
    close();
  }

  function paintChoice(): void {
    choice.children[0]!.classList.toggle('is-selected', yes);
    choice.children[1]!.classList.toggle('is-selected', !yes);
  }

  function interact(): void {
    const [dx, dy] = DELTA[player.facing];
    const id = spotAt.get(key(player.x + dx, player.y + dy));
    const spot = id ? SPOTS[id] : undefined;
    if (spot) open(spot);
  }

  function begin(): void {
    if (started) return;
    started = true;
    title.hidden = true;
    hud.hidden = false;
    context.sound.play('select');
  }

  return {
    start(next) {
      context = next;
      const { ui } = context;
      ui.classList.add('screen-quest');
      buildWorld();

      labels = h('div', { class: 'quest-labels', 'aria-hidden': 'true' });
      for (const building of BUILDINGS)
        labels.append(
          h(
            'span',
            {
              style: `left:${building.x * T}px;top:${2 * T + 31}px;width:${5 * T}px`,
            },
            building.name,
          ),
        );
      hud = h('p', { class: 'quest-hud', hidden: '' }, `★ 0/${TOTAL}`);
      text = h('p', { class: 'quest-text', 'aria-hidden': 'true' });
      spoken = h('p', { class: 'sr-only', 'aria-live': 'polite' });
      const option = (label: string, value: boolean) => {
        const element = h('span', {}, label);
        // Choose first; the click then carries on to the box, which acts on it.
        element.addEventListener('click', () => {
          yes = value;
          typed = (pages[page] ?? '').length;
          paintChoice();
        });
        return element;
      };
      choice = h(
        'p',
        { class: 'quest-choice', hidden: '' },
        option('Yes', true),
        option('No', false),
      );
      box = h('div', { class: 'quest-box', hidden: '' }, text, choice, spoken);
      box.addEventListener('click', () => advance());
      title = h(
        'button',
        { class: 'quest-title', type: 'button' },
        h('span', { class: 'quest-logo' }, 'Grant Quest'),
        h('span', { class: 'quest-tag' }, 'A very short RPG about one guy'),
        h('span', { class: 'lcd-blink' }, 'Press Start'),
      );
      title.addEventListener('click', begin);
      ui.append(labels, hud, box, title);
    },

    stop() {},

    press(button: Button, repeat) {
      if (['up', 'down', 'left', 'right'].includes(button)) {
        if (repeat) return;
        const facing = button as Facing;
        if (choosing && (facing === 'left' || facing === 'right')) {
          yes = facing === 'left';
          context.sound.play('move');
          return paintChoice();
        }
        directions.push(facing);
        // A quick tap can press and release between two frames; remember it
        // so the character still takes that one step (or turns to face a wall).
        tap = facing;
        return;
      }
      if (repeat) return;
      if (!started) {
        if (button === 'start' || button === 'a') begin();
        else if (button === 'b') context.quit();
        return;
      }
      if (pages.length) {
        if (button === 'a' || button === 'start') advance();
        else if (button === 'b' && choosing) {
          context.sound.play('back');
          close();
        }
        return;
      }
      if (button === 'a') interact();
      else if (button === 'select') context.quit();
    },

    release(button) {
      const index = directions.lastIndexOf(button as Facing);
      if (index >= 0) directions.splice(index, 1);
    },

    update() {
      tick++;
      if (!started) return;
      if (pages.length) {
        const current = pages[page] ?? '';
        if (typed < current.length) {
          typed++;
          if (typed % 3 === 0) context.sound.play('blip');
        }
        tap = null;
        return;
      }
      if (!player.moving) {
        const facing = directions.at(-1) ?? tap;
        tap = null;
        if (!facing) return;
        player.facing = facing;
        const [dx, dy] = DELTA[facing];
        if (solid[player.y + dy]?.[player.x + dx] ?? true) return;
        player.x += dx;
        player.y += dy;
        player.moving = true;
        player.parity ^= 1;
      }
      const speed = context.held('b') ? 3.2 : 1.6;
      const targetX = player.x * T;
      const targetY = player.y * T;
      player.px +=
        Math.sign(targetX - player.px) *
        Math.min(speed, Math.abs(targetX - player.px));
      player.py +=
        Math.sign(targetY - player.py) *
        Math.min(speed, Math.abs(targetY - player.py));
      if (player.px === targetX && player.py === targetY) player.moving = false;
    },

    draw() {
      const { g } = context;
      const camX = Math.round(
        Math.max(0, Math.min(W * T - VIEW_W, player.px + 8 - VIEW_W / 2)),
      );
      const camY = Math.round(
        Math.max(0, Math.min(H * T - VIEW_H, player.py + 8 - VIEW_H / 2)),
      );
      g.drawImage(world, -camX, -camY);
      labels.style.transform = `translate(${-camX}px, ${-camY}px)`;
      const fill = (
        color: string,
        x: number,
        y: number,
        w: number,
        h: number,
      ) => {
        g.fillStyle = color;
        g.fillRect(Math.round(x) - camX, Math.round(y) - camY, w, h);
      };

      // Fountain spray and ripples.
      const beat = Math.floor(tick / 10) % 4;
      fill('#ffffff', 19 * T - 1, 12 * T - 6 - (beat % 2), 2, 5 + (beat % 2));
      fill('#ffffff', 19 * T - 4 + beat, 12 * T + 3, 2, 1);
      fill('#ffffff', 19 * T + 3 - beat, 12 * T - 4, 2, 1);
      fill('#bfeeff', 19 * T - 7 + beat * 2, 12 * T + 6, 3, 1);

      // Smoke off the smoker.
      for (let i = 0; i < 3; i++) {
        const age = (tick / 2 + i * 22) % 66;
        const drift = Math.sin((age + i * 9) / 9) * 3;
        fill(
          age < 33 ? '#e9ecf2' : '#c9cfdd',
          27 * T + 11 + drift,
          11 * T - 3 - age / 3,
          age < 44 ? 3 : 2,
          age < 44 ? 3 : 2,
        );
      }

      // Beacon on the Limelight roof, and the arcade cabinet's screen.
      if (Math.floor(tick / 24) % 2)
        fill('#f3ff9c', 34 * T + 6, 2 * T - 3, 4, 4);
      fill('#3b3f52', 34 * T + 7, 2 * T + 1, 2, 3);
      fill(
        ['#4cc9f0', '#3ddc97', '#ffc93c'][Math.floor(tick / 18) % 3]!,
        41 * T + 4,
        11 * T + 5,
        8,
        4,
      );

      g.drawImage(
        sprite('left', 0, COACH, 'coach'),
        12 * T - camX,
        12 * T - camY,
      );
      g.drawImage(
        sprite('down', 0, LOCAL, 'local'),
        17 * T - camX,
        10 * T - camY,
      );

      const step = player.moving
        ? (Math.floor(tick / 6) + player.parity) % 2
          ? 1
          : 2
        : 0;
      g.drawImage(
        sprite(player.facing, step),
        Math.round(player.px) - camX,
        Math.round(player.py) - camY,
      );

      if (pages.length) text.textContent = (pages[page] ?? '').slice(0, typed);
      box.classList.toggle(
        'is-waiting',
        pages.length > 0 && typed >= (pages[page] ?? '').length && !choosing,
      );
    },
  };
}
