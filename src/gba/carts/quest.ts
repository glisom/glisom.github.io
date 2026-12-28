import type { CartId } from '../../data/carts';
import { mailbox, signpost, tree } from '../art';
import { h } from '../dom';
import {
  BABY,
  baby,
  GRANT,
  PERSON,
  person,
  robot,
  stork,
  type Facing,
  type Look,
  type Step,
} from '../people';
import { createEspresso, type Espresso } from '../quest/espresso';
import {
  boastText,
  heart,
  HOUSE,
  HOUSES,
  SETTLED,
  type Fill,
  type House,
} from '../quest/houses';
import { INK } from '../pix';
import type { Button, Cart, CartContext } from '../types';

const T = 16;
const W = 58;
const H = 18;
const VIEW_W = 240;
const VIEW_H = 160;
const ROAD_Y = 6;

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
  /** After the last page, offer another cartridge, or a turn at the machine. */
  offer?: { question: string; to: CartId | 'espresso' };
  /** The welcome sign explains the controls and is not a fact to collect. */
  uncounted?: boolean;
}

export const SPOTS: Record<string, Spot> = {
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
    offer: { to: 'link', question: 'Load Link Cable to get in touch?' },
  },
  ku: {
    id: 'ku',
    pages: [
      'University of Kansas. Grant taught himself to code at 16, then came here to study it.',
      'On the side he co-founded a mobile development freelancing business that found fellow students real work.',
    ],
  },
  graduation: {
    id: 'graduation',
    pages: [
      'Grant graduated from KU with a degree in computer science.',
      "He also won the department's Niehaus design award.",
    ],
  },
  cerner: {
    id: 'cerner',
    pages: [
      'Cerner. Grant led five engineers and built the framework behind 50+ patient apps for major health systems.',
      'He also worked with Apple on early HealthKit integrations.',
    ],
  },
  illuminate: {
    id: 'illuminate',
    pages: [
      'Illuminate. As Head of Engineering, Grant led AI that caught missed cancers and aneurysms at UC Davis, Kaiser, and Mayo.',
      'Year one: dozens of surgeries, and hundreds of patients followed up.',
    ],
  },
  realwork: {
    id: 'realwork',
    pages: [
      'RealWork. Grant built the mobile app that reached 1,000+ customers in its first year.',
      'Then he ran an 11-person team, more than doubled its releases, and helped sales to a record $102k MRR.',
      'Their AI voice agent lifted review conversion 10% in its first month.',
    ],
  },
  limelight: {
    id: 'limelight',
    pages: [
      'Limelight. Grant works here today, as Founding AI Engineer.',
      'He builds AI employees for B2B marketing teams, like Ivy, an AI influencer manager.',
    ],
  },
  groundwork: {
    id: 'groundwork',
    pages: [
      "Groundwork AI. Grant's own company.",
      'It takes teams from curious about AI to using it at work, with coaching, workshops, and custom agents.',
    ],
  },
  baby: {
    id: 'baby',
    pages: [
      'Grant had a baby girl.',
      'Everything before this was the tutorial.',
      'She joined your party!',
    ],
  },
  coach: {
    id: 'coach',
    pages: ['Grant plays tennis. He will not go easy on you.'],
    offer: { to: 'tennis', question: 'Load Grant Slam Tennis?' },
  },
  fountain: {
    id: 'fountain',
    pages: ['Kansas City, Missouri. City of Fountains, and home base.'],
  },
  watches: {
    id: 'watches',
    pages: ['Watches. Grant is a watch collector, like all dads in their 30s.'],
  },
  coffee: {
    id: 'coffee',
    pages: ['Coffee. Grant is a coffee snob, like all dads in their 30s.'],
    offer: { to: 'espresso', question: 'Step behind the bar and pull a shot?' },
  },
  newsstand: {
    id: 'newsstand',
    pages: ['A newsstand. Grant writes down what he builds and learns.'],
    offer: { to: 'devlog', question: 'Load Dev Log to read the blog?' },
  },
  cabinet: {
    id: 'cabinet',
    pages: ['An arcade cabinet full of apps Grant made.'],
    offer: { to: 'arcade', question: 'Load App Arcade?' },
  },
};

/** Grant, once he has brewed himself a coffee. */
const CAFFEINATED: Look = { ...GRANT, coffee: true };

const TOTAL = Object.values(SPOTS).filter((spot) => !spot.uncounted).length;

const COACH: Look = {
  hair: '#2b2d42',
  skin: '#c98d62',
  shirt: '#ffffff',
  pants: '#1d5fa8',
  shoes: '#ffffff',
  shorts: true,
  hat: { shape: 'visor', color: '#1d5fa8' },
};

/** Townspeople with a job to do. `counter` hides their legs behind a stall. */
const TOWNSFOLK: {
  id: string;
  look: Look;
  facing: Facing;
  /** In tiles; half tiles stand between two. */
  x: number;
  y: number;
  counter?: boolean;
}[] = [
  { id: 'coach', look: COACH, facing: 'left', x: 12, y: 12 },
  {
    id: 'barista',
    look: {
      hair: '#4a2c1a',
      skin: '#8f5a3a',
      shirt: '#ffffff',
      pants: '#2f8f5b',
      shoes: '#2b2d42',
      long: true,
    },
    facing: 'down',
    x: 35.5,
    y: 10,
    counter: true,
  },
  {
    id: 'vendor',
    look: {
      hair: '#c9cfdd',
      skin: '#f0c090',
      shirt: '#2b2d42',
      pants: '#2b2d42',
      shoes: '#2b2d42',
      hat: { shape: 'visor', color: '#2f6fde' },
    },
    facing: 'down',
    x: 43.5,
    y: 10,
    counter: true,
  },
  {
    id: 'kid',
    look: {
      hair: '#e0a030',
      skin: '#f6cfa6',
      shirt: '#e0398c',
      pants: '#2b4a8c',
      shoes: '#ffffff',
    },
    facing: 'left',
    x: 51,
    y: 11,
  },
];

/** How long a door takes to swing, in frames. */
const DOOR_FRAMES = 10;
const BLIND_FRAMES = 18;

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
  /** The house whose door is open, and for how many frames it has been. */
  let guest: { house: House; age: number; leaving: boolean } | null = null;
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
  /**
   * The baby, once you have been to her house. She crawls to the tile you just
   * left, so she is always one step behind and never in the way.
   */
  let crawler: {
    x: number;
    y: number;
    px: number;
    py: number;
    facing: Facing;
    /** Frames since she last moved. */
    rest: number;
  } | null = null;
  const directions: Facing[] = [];
  let tick = 0;
  /** How far the camera has tipped up, 0 to 1, to show a house's whole roof. */
  let lift = 0;
  let started = false;
  let finished = false;
  /** The espresso machine, while you are at it, and what you leave with. */
  let espresso: Espresso | null = null;
  let coffee = false;
  /** Frames left of the blinds that open on a change of scene. */
  let blinds = 0;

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
  let boast: HTMLElement;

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
    fill(INK, 7 * T + 7, 10 * T - 2, 2, 4 * T + 4);
    fill('#ffffff', 7 * T + 7, 10 * T - 2, 2, 2);
    for (let y = 10; y <= 13; y++) block(7, y);

    // Houses: roof on top, wall and door below, like every town in every RPG.
    for (const house of HOUSES) {
      const at = inside(fill, house);
      paintShell(at, house);
      house.build?.(at);
      for (let i = 0; i < 5; i++)
        for (let j = 2; j <= 5; j++)
          block(house.x + i, j, i === 2 && j === 5 ? house.id : undefined);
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
      [32, 10],
      [31, 14],
      [39, 10],
      [39, 13],
      [47, 10],
      [47, 14],
      [54, 9],
      [54, 13],
      [5, 15],
      [9, 16],
      [13, 15],
      [20, 16],
      [25, 16],
      [30, 15],
      [35, 16],
      [41, 15],
      [45, 16],
      [50, 15],
    );
    for (const [x, y] of trees) {
      if (solid[y]![x]) continue;
      g.drawImage(treeArt, x * T, y * T);
      block(x, y);
    }

    // Flowers are decoration only.
    for (let i = 0; i < 90; i++) {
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
    const sx = 28 * T;
    const sy = 11 * T;
    fill('#7a4a21', sx + 6, sy, 4, 13);
    fill(INK, sx + 4, sy + 2, 8, 10);
    fill(INK, sx + 3, sy + 3, 10, 8);
    fill('#e3b23a', sx + 4, sy + 3, 8, 8);
    fill('#f4e3c4', sx + 5, sy + 4, 6, 6);
    fill(INK, sx + 8, sy + 5, 1, 3);
    fill(INK, sx + 9, sy + 7, 1, 1);
    fill('#e3b23a', sx + 13, sy + 6, 1, 2);
    fill(INK, sx + 7, sy + 13, 2, 3);
    block(28, 11, 'watches');

    // Coffee cart with a striped awning.
    const cx = 35 * T;
    const cy = 11 * T;
    for (let i = 0; i < 8; i++)
      fill(i % 2 ? '#ffffff' : '#e04b3a', cx + i * 4, cy, 4, 5);
    fill(INK, cx, cy + 5, 32, 1);
    fill('#7a4a21', cx + 1, cy + 6, 30, 8);
    fill('#ffffff', cx + 13, cy + 7, 6, 5);
    fill('#7a4a21', cx + 14, cy + 6, 4, 1);
    fill(INK, cx + 4, cy + 14, 3, 2);
    fill(INK, cx + 25, cy + 14, 3, 2);
    for (const y of [10, 11]) for (const x of [35, 36]) block(x, y, 'coffee');

    // Newsstand.
    const nx = 43 * T;
    const ny = 11 * T;
    fill('#2f6fde', nx, ny, 32, 5);
    fill(INK, nx, ny + 5, 32, 1);
    fill('#f4e3c4', nx + 1, ny + 6, 30, 9);
    for (let i = 0; i < 4; i++) {
      fill('#ffffff', nx + 3 + i * 7, ny + 8, 5, 6);
      fill('#9aa7c7', nx + 4 + i * 7, ny + 10, 3, 1);
      fill('#9aa7c7', nx + 4 + i * 7, ny + 12, 3, 1);
    }
    for (const y of [10, 11])
      for (const x of [43, 44]) block(x, y, 'newsstand');

    // Arcade cabinet; its screen is animated in draw().
    const ax = 50 * T;
    const ay = 11 * T;
    fill(INK, ax + 2, ay, 12, 16);
    fill('#e0398c', ax + 3, ay + 1, 10, 3);
    fill('#e0398c', ax + 3, ay + 10, 10, 5);
    fill('#ffc93c', ax + 5, ay + 11, 2, 2);
    fill('#4cc9f0', ax + 9, ay + 11, 2, 2);
    block(50, 11, 'cabinet');
    block(51, 11, 'cabinet');

    block(12, 12, 'coach');
  }

  /** A person, cached. `blink` only shows on someone standing still. */
  function sprite(
    name: string,
    look: Look | 'robot',
    facing: Facing,
    step: Step,
    blink = false,
  ): HTMLCanvasElement {
    const id = `${name}:${facing}:${step}:${blink}`;
    let canvas = sprites.get(id);
    if (!canvas) {
      canvas = (
        look === 'robot' ? robot(blink) : person(facing, step, look, blink)
      ).toCanvas();
      sprites.set(id, canvas);
    }
    return canvas;
  }

  /** Everyone blinks, but not at once. */
  function blinking(seed: number): boolean {
    return !context.reducedMotion && (tick + seed * 53) % 210 < 7;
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
    const house = HOUSES.find(({ id }) => id === spot.id);
    if (house) {
      guest = {
        house,
        age: context.reducedMotion ? SETTLED : 0,
        leaving: false,
      };
      boast.hidden = !house.boast;
      boast.style.left = `${house.x * T + HOUSE.w / 2}px`;
    }
  }

  function close(): void {
    box.hidden = true;
    boast.hidden = true;
    if (guest) {
      if (guest.house.id === 'baby' && !crawler) {
        // Out of the door she was standing in.
        const [x, y] = [guest.house.x + 2, ROAD_Y - 1];
        crawler = { x, y, px: x * T, py: y * T, facing: 'down', rest: 0 };
      }
      guest.leaving = true;
      guest.age = context.reducedMotion ? 0 : DOOR_FRAMES;
    }
    pages = [];
    // A dialog that ended on Yes/No must not leave the prompt armed, or Left
    // and Right would keep steering it instead of the character.
    choosing = false;
    choice.hidden = true;
    offer = undefined;
    if (found.size === TOTAL && !finished) {
      finished = true;
      context.sound.play('win');
      say([
        'That is every fact in town. You know Grant now.',
        'Thanks for playing. The other cartridges have the rest.',
      ]);
    }
  }

  /** Open the box on something that is not one of the facts. */
  function say(lines: string[]): void {
    pages = lines;
    page = 0;
    typed = 0;
    offer = undefined;
    box.hidden = false;
    spoken.textContent = lines.join(' ');
  }

  /** Step behind the coffee cart's bar. The town waits where it is. */
  function pullShot(): void {
    pages = [];
    choosing = false;
    choice.hidden = true;
    box.hidden = true;
    labels.hidden = true;
    hud.hidden = true;
    blinds = context.reducedMotion ? 0 : BLIND_FRAMES;
    const back = () => {
      espresso?.close();
      espresso = null;
      labels.hidden = false;
      hud.hidden = false;
      blinds = context.reducedMotion ? 0 : BLIND_FRAMES;
    };
    espresso = createEspresso(context, {
      done(seconds) {
        back();
        coffee = true;
        say([
          `A ${seconds}-second shot. The barista nods.`,
          'Grant gets it to go.',
        ]);
      },
      leave() {
        back();
        close();
      },
    });
  }

  function advance(): void {
    const current = pages[page] ?? '';
    if (typed < current.length) {
      typed = current.length;
      return;
    }
    if (choosing) {
      context.sound.play('select');
      if (!yes || !offer) return close();
      return offer.to === 'espresso' ? pullShot() : context.swap(offer.to);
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

  /** Move the brush to a house's own corner. */
  function inside(fill: Fill, house: House): Fill {
    return (color, x, y, w, h) => fill(color, house.x * T + x, 2 * T + y, w, h);
  }

  /** The parts of a house that never move. */
  function paintShell(fill: Fill, house: House): void {
    const { door } = HOUSE;
    if (house.hall) {
      // A pediment stepping up to a point, over a row of columns.
      for (let i = 0; i < 11; i++) {
        fill(house.roofDark, 38 - i * 3.5, i * 2, 4 + i * 7, 2);
        fill(house.roof, 39 - i * 3.5, i * 2 + 1, 2 + i * 7, 1);
      }
      fill(house.roofDark, 0, 22, 80, 8);
      fill(house.roof, 1, 23, 78, 3);
    } else {
      fill(house.roofDark, 0, 0, 80, 30);
      fill(house.roof, 2, 2, 76, 24);
      // Shingles: each course is offset from the one above it.
      for (let row = 0; row < 4; row++) {
        const y = 7 + row * 6;
        fill(house.roofDark, 2, y, 76, 1);
        for (let x = 5 + (row % 2) * 5; x < 78; x += 10)
          fill(house.roofDark, x, y - 3, 1, 3);
      }
      fill('rgba(255,255,255,.28)', 2, 2, 76, 1);
    }
    fill(house.wall, 1, 30, 78, 34);
    fill(INK, 0, 30, 1, 34);
    fill(INK, 79, 30, 1, 34);
    fill('rgba(27,22,64,.18)', 1, 30, 78, 3);
    fill('rgba(27,22,64,.1)', 1, 60, 78, 4);
    if (house.hall)
      for (const x of [1, 22, 53, 74]) {
        fill('#cfc8e6', x, 42, 5, 22);
        fill('#ffffff', x + 1, 42, 2, 22);
      }
    else
      for (const x of [8, 60]) {
        fill(INK, x, 40, 12, 12);
        fill('#9fdcf5', x + 1, 41, 10, 10);
        fill('#ffffff', x + 2, 42, 3, 3);
        fill(INK, x + 6, 41, 1, 10);
      }
    fill(INK, door.x, door.y, door.w, door.h);
    fill(house.roofDark, door.x + 1, door.y + 1, door.w - 2, door.h - 1);
    fill('rgba(255,255,255,.22)', door.x + 3, door.y + 3, 6, 6);
    fill('#ffc93c', door.x + 11, door.y + 12, 2, 2);
  }

  /** The moving parts, and whoever comes to the door. */
  function paintHouse(
    house: House,
    fill: Fill,
    clock: number,
    camX: number,
    camY: number,
  ): void {
    const { g } = context;
    const { door } = HOUSE;
    const place = (
      art: HTMLCanvasElement,
      x: number,
      y: number,
      rows = art.height,
    ) =>
      g.drawImage(
        art,
        0,
        0,
        art.width,
        rows,
        Math.round(house.x * T + x) - camX,
        Math.round(2 * T + y) - camY,
        art.width,
        rows,
      );
    const visit = guest?.house === house ? guest : null;
    const age = visit && !visit.leaving ? visit.age : -1;

    house.idle?.(fill, clock);
    house.neighbours?.forEach(({ look, x, y }, i) => {
      const hop =
        age >= 0 && !context.reducedMotion
          ? Math.abs(Math.sin((age + i * 9) / 7)) * 4
          : 0;
      place(
        sprite(`${house.id}${i}`, look, 'down', 0, blinking(i + house.x)),
        x,
        y - hop,
      );
    });

    if (visit) {
      // The door swings back on its hinge, and the light is on inside.
      const open = Math.min(1, visit.age / DOOR_FRAMES);
      fill('#fff0b8', door.x + 1, door.y + 1, door.w - 2, door.h - 1);
      fill('#ffd772', door.x + 1, door.y + 16, door.w - 2, door.h - 16);
      const leaf = Math.round((door.w - 2) * (1 - open * 0.86));
      if (house.resident && open === 1) {
        const up = Math.min(1, (visit.age - DOOR_FRAMES) / 10);
        const drop = Math.round((1 - up) * 14) + 2;
        const art = sprite(
          house.id,
          house.resident,
          'down',
          0,
          blinking(house.x),
        );
        place(art, door.x, door.y - 2 + drop, PERSON.h - drop);
      }
      fill(house.roofDark, door.x + 1, door.y + 1, leaf, door.h - 1);
      if (!house.hall)
        for (const x of [9, 61]) {
          fill('#ffe58a', x, 41, 10, 10);
          fill(INK, x + 5, 41, 1, 10);
        }
    }
    if (age < 0) return;
    house.knock?.(fill, age);
    // The stork only has to come once.
    if (house.id === 'baby' && !crawler) deliver(place, fill, age);
    if (house.boast) boast.textContent = boastText(house.boast, age);
  }

  /** Black slats that open to show a new scene. */
  function drawBlinds(): void {
    if (!blinds) return;
    const slat = Math.ceil((blinds / BLIND_FRAMES) * 20);
    context.g.fillStyle = INK;
    for (let y = 0; y < VIEW_H; y += 20) context.g.fillRect(0, y, VIEW_W, slat);
  }

  function crawling(facing: Facing, step: Step, shut: boolean) {
    const id = `baby:${facing}:${step}:${shut}`;
    let art = sprites.get(id);
    if (!art) sprites.set(id, (art = baby(facing, step, shut).toCanvas()));
    return art;
  }

  /** The stork flies in, sets the bundle on the step, and heads home. */
  function deliver(
    place: (art: HTMLCanvasElement, x: number, y: number) => void,
    fill: Fill,
    age: number,
  ): void {
    const flap = Math.floor(age / 7) % 2 === 0;
    const arrive = 50;
    const bird = (bundle: boolean) => {
      const id = `stork:${flap}:${bundle}`;
      let art = sprites.get(id);
      if (!art) sprites.set(id, (art = stork(flap, bundle).toCanvas()));
      return art;
    };
    if (age < arrive) {
      const t = 1 - (1 - age / arrive) ** 2;
      place(bird(true), -90 + t * 105, -20 + t * 58);
      return;
    }
    const away = age - arrive;
    if (away < 90) place(bird(false), 15 + away * 1.4, 38 - away * 0.9);
    // On the doorstep, already on her hands and knees and rocking to go.
    place(
      crawling('down', 0, blinking(9)),
      32 + Math.round(Math.sin(age / 12)),
      43,
    );
  }

  return {
    start(next) {
      context = next;
      const { ui } = context;
      ui.classList.add('screen-quest');
      buildWorld();

      labels = h('div', { class: 'quest-labels', 'aria-hidden': 'true' });
      for (const building of HOUSES)
        labels.append(
          h(
            'span',
            {
              style: `left:${building.x * T}px;top:${2 * T + 31}px;width:${5 * T}px`,
            },
            building.name,
          ),
        );
      boast = h('span', { class: 'quest-boast', hidden: '' });
      labels.append(boast);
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
      if (espresso) {
        if (!repeat) espresso.press(button);
        return;
      }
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
      if (blinds) blinds--;
      if (espresso) return espresso.update();
      const raised = guest && !guest.leaving ? 1 : 0;
      lift = context.reducedMotion
        ? raised
        : lift +
          Math.sign(raised - lift) * Math.min(0.08, Math.abs(raised - lift));
      if (guest) {
        guest.age += guest.leaving ? -1 : context.reducedMotion ? 0 : 1;
        if (guest.leaving && guest.age <= 0) guest = null;
      }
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
        if (crawler) {
          // Turning back swaps the two of you, so she faces where she is going.
          const [bx, by] = [player.x - crawler.x, player.y - crawler.y];
          if (bx || by)
            crawler.facing =
              bx > 0 ? 'right' : bx < 0 ? 'left' : by > 0 ? 'down' : 'up';
          crawler.x = player.x;
          crawler.y = player.y;
        }
        player.x += dx;
        player.y += dy;
        player.moving = true;
        player.parity ^= 1;
      }
      const speed = context.held('b') ? 3.2 : 1.6;
      if (crawler) {
        const [bx, by] = [
          crawler.x * T - crawler.px,
          crawler.y * T - crawler.py,
        ];
        crawler.rest = bx || by ? 0 : crawler.rest + 1;
        crawler.px += Math.sign(bx) * Math.min(speed, Math.abs(bx));
        crawler.py += Math.sign(by) * Math.min(speed, Math.abs(by));
      }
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
      if (espresso) {
        espresso.draw();
        return drawBlinds();
      }
      const camX = Math.round(
        Math.max(0, Math.min(W * T - VIEW_W, player.px + 8 - VIEW_W / 2)),
      );
      const restY = Math.max(
        0,
        Math.min(H * T - VIEW_H, player.py + 8 - VIEW_H / 2),
      );
      // Knock on a door and the camera tips up, to make room above the roof.
      const ease = lift * lift * (3 - 2 * lift);
      const camY = Math.round(restY + (2 - restY) * ease);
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

      // The arcade cabinet's screen.
      fill(
        ['#4cc9f0', '#3ddc97', '#ffc93c'][Math.floor(tick / 18) % 3]!,
        50 * T + 4,
        11 * T + 5,
        8,
        4,
      );

      const clock = context.reducedMotion ? 0 : tick;
      for (const house of HOUSES) {
        const left = house.x * T - camX;
        if (left > VIEW_W + 20 || left < -HOUSE.w - 20) continue;
        paintHouse(house, inside(fill, house), clock, camX, camY);
      }

      // Everyone on foot, furthest away first so nearer people overlap them.
      const walk = Math.floor(tick / 6) % 2;
      const step: Step = player.moving && walk ? (player.parity ? 1 : 2) : 0;
      const crowd = TOWNSFOLK.map((folk, i) => ({
        x: folk.x * T,
        y: folk.y * T,
        rows: folk.counter ? 17 : PERSON.h,
        art: sprite(folk.id, folk.look, folk.facing, 0, blinking(i + 1)),
      }));
      if (crawler) {
        const { px, py, facing, rest } = crawler;
        const crawl: Step = rest ? 0 : Math.floor(tick / 7) % 2 ? 1 : 2;
        const shut = rest > 0 && blinking(9);
        crowd.push({
          x: Math.round(px),
          y: Math.round(py),
          rows: BABY.h,
          art: crawling(facing, crawl, shut),
        });
      }
      crowd.push({
        x: Math.round(player.px),
        y: Math.round(player.py),
        rows: PERSON.h,
        art: sprite(
          coffee ? 'grant-coffee' : 'grant',
          coffee ? CAFFEINATED : GRANT,
          player.facing,
          step,
          blinking(0),
        ),
      });
      crowd.sort((a, b) => a.y - b.y);
      for (const { x, y, rows, art } of crowd) {
        // Someone behind a counter is cut off at the waist, right on top of it.
        const cut = rows < art.height;
        const top = y + T - rows - (cut ? 0 : 1);
        if (!cut) fill('rgba(27,22,64,.22)', x + 2, y + T - 3, 12, 3);
        g.drawImage(
          art,
          0,
          0,
          PERSON.w,
          rows,
          x - camX,
          top - camY,
          PERSON.w,
          rows,
        );
      }

      // Left alone for a while, she sends up a heart.
      if (crawler && crawler.rest > 60 && !context.reducedMotion) {
        const rise = (crawler.rest - 60) % 150;
        if (rise < 45)
          heart(
            fill,
            crawler.px + 5 + Math.sin(rise / 6) * 2,
            crawler.py - 4 - rise * 0.4,
            '#ff6fa5',
          );
      }

      // It stays hot, too.
      if (coffee && !context.reducedMotion) {
        const hand = { down: 2, right: 13, left: 2, up: 13 }[player.facing];
        for (let i = 0; i < 2; i++) {
          const rise = (tick + i * 24) % 48;
          fill(
            `rgba(255,255,255,${(0.85 * (1 - rise / 48)).toFixed(2)})`,
            player.px + hand + Math.sin(rise / 7 + i * 2) * 1.4,
            player.py - rise / 6,
            1,
            2,
          );
        }
      }

      // The coach's racket, bouncing a ball while he waits.
      const bounce = Math.abs(Math.sin(clock / 14)) * 9;
      fill(INK, 12 * T - 5, 12 * T + 1, 6, 7);
      fill('#ffffff', 12 * T - 4, 12 * T + 2, 4, 5);
      fill('#7a4a21', 12 * T - 2, 12 * T + 8, 2, 4);
      fill('#d7f037', 12 * T - 3, 12 * T - 3 - bounce, 2, 2);

      if (pages.length) text.textContent = (pages[page] ?? '').slice(0, typed);
      box.classList.toggle(
        'is-waiting',
        pages.length > 0 && typed >= (pages[page] ?? '').length && !choosing,
      );
      drawBlinds();
    },
  };
}
