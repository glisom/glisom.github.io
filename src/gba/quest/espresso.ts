import { h } from '../dom';
import type { Button, CartContext } from '../types';
import type { Fill } from './houses';
import {
  bar,
  CHUTE,
  CUP,
  locked,
  portafilter,
  SCREEN,
  SPOUT,
  stoneware,
  tamper,
} from './machine';

export type Stage = 'grind' | 'tamp' | 'lock' | 'pull' | 'done';
type Timed = Exclude<Stage, 'lock' | 'done'>;

/**
 * What counts as good at each step: grams of coffee, the tilt of the tamper
 * from -1 to 1, and seconds of brewing. Every miss widens the target by
 * `slack` on both sides, so nobody is stuck behind the bar.
 */
export const TARGET: Record<
  Timed,
  { from: number; to: number; slack: number; max: number }
> = {
  grind: { from: 17, to: 19, slack: 0.7, max: 24 },
  tamp: { from: -0.35, to: 0.35, slack: 0.12, max: Infinity },
  pull: { from: 25, to: 30, slack: 1.5, max: 40 },
};

const ASK: Record<Timed, [ready: string, running: string]> = {
  grind: [
    'Grind 18 grams of beans. Press A to start.',
    'Press A to stop at 18 grams.',
  ],
  tamp: ['', 'Tamp it flat. Press A when the tamper is level.'],
  pull: [
    'Locked in. Press A to pull the shot.',
    'Press A to stop between 25 and 30 seconds.',
  ],
};

const MISS: Record<Timed, [under: string, over: string]> = {
  grind: [
    'Too little. That is basically tea. Press A to try again.',
    'Too much. Grant does have to sleep. Press A to try again.',
  ],
  tamp: [
    'Crooked. Try again when it is level.',
    'Crooked. Try again when it is level.',
  ],
  pull: [
    'Sour. It needed longer. Press A to pull another.',
    'Bitter. It ran too long. Press A to pull another.',
  ],
};

/** Frames the handle takes to swing up into the machine. */
const LOCK_FRAMES = 34;

export interface Brew {
  readonly stage: Stage;
  /** Whether this step is moving, or waiting for a press to start. */
  readonly running: boolean;
  /** Grams, tilt or seconds, depending on the step. */
  readonly value: number;
  /** Frames since this step began. */
  readonly age: number;
  readonly message: string;
  /** Whether a press right now would be a good one. */
  readonly ready: boolean;
  /** What a press did, so the caller can make the right noise. */
  press(): 'start' | 'good' | 'miss' | 'leave' | null;
  /** One sixtieth of a second. */
  tick(): 'miss' | 'locked' | null;
}

/** The rules of the game, with nothing drawn, so a test can play it too. */
export function brew(): Brew {
  let stage: Stage = 'grind';
  let running = false;
  let value = 0;
  let age = 0;
  let misses = 0;
  let message = ASK.grind[0];

  const timed = (): Timed | null =>
    stage === 'lock' || stage === 'done' ? null : stage;
  const good = () => {
    const step = timed();
    if (!step || !running) return false;
    const { from, to, slack } = TARGET[step];
    return value >= from - slack * misses && value <= to + slack * misses;
  };
  const enter = (next: Stage, text: string) => {
    stage = next;
    age = 0;
    misses = 0;
    running = next === 'tamp';
    message = text;
    if (next !== 'done') value = 0;
  };
  const miss = (step: Timed) => {
    message = MISS[step][value < TARGET[step].from ? 0 : 1];
    misses++;
    // The tamper keeps swaying; the others wait for you to start again.
    running = step === 'tamp';
    return 'miss' as const;
  };

  return {
    get stage() {
      return stage;
    },
    get running() {
      return running;
    },
    get value() {
      return value;
    },
    get age() {
      return age;
    },
    get message() {
      return message;
    },
    get ready() {
      return good();
    },
    press() {
      if (stage === 'done') return 'leave';
      const step = timed();
      if (!step) return null;
      if (!running) {
        running = true;
        value = 0;
        message = ASK[step][1];
        return 'start';
      }
      if (!good()) return miss(step);
      if (step === 'grind') enter('tamp', ASK.tamp[1]);
      else if (step === 'tamp') enter('lock', 'Nice and flat.');
      else
        enter(
          'done',
          `${Math.floor(value)} seconds. A proper shot. Press A to take it.`,
        );
      return 'good';
    },
    tick() {
      age++;
      if (stage === 'lock' && age >= LOCK_FRAMES) {
        enter('pull', ASK.pull[0]);
        return 'locked';
      }
      const step = timed();
      if (!step || !running) return null;
      if (step === 'grind') value += 0.1;
      else if (step === 'pull') value += 0.125;
      else value = Math.sin(age / 21);
      return value >= TARGET[step].max ? miss(step) : null;
    },
  };
}

const GLYPHS: Record<string, readonly number[]> = {
  '0': [7, 5, 5, 5, 7],
  '1': [2, 6, 2, 2, 7],
  '2': [7, 1, 7, 4, 7],
  '3': [7, 1, 7, 1, 7],
  '4': [5, 5, 7, 1, 1],
  '5': [7, 4, 7, 1, 7],
  '6': [7, 4, 7, 5, 7],
  '7': [7, 1, 1, 2, 2],
  '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 7],
};

/** What the round screen reads: grams as 18.0, seconds as 0:28. */
export function readout(stage: Stage, value: number): string {
  if (stage === 'grind') return value.toFixed(1);
  return `0:${String(Math.floor(value)).padStart(2, '0')}`;
}

/** Digits three wide and five tall, drawn double size and centred. */
function digits(fill: Fill, text: string, cx: number, y: number): void {
  const width = [...text].reduce((sum, c) => sum + (GLYPHS[c] ? 7 : 3), -1);
  let x = Math.round(cx - width / 2);
  for (const char of text) {
    const rows = GLYPHS[char];
    if (rows)
      rows.forEach((bits, j) => {
        for (let i = 0; i < 3; i++)
          if (bits & (4 >> i)) fill('#bfeeff', x + i * 2, y + j * 2, 2, 2);
      });
    else {
      fill('#bfeeff', x, y + 8, 2, 2);
      if (char === ':') fill('#bfeeff', x, y + 3, 2, 2);
    }
    x += rows ? 7 : 3;
  }
}

/** The gauge round the edge of the screen, open at the bottom like the real one. */
function gauge(fill: Fill, share: number, from: number, to: number): void {
  for (let i = 0; i <= 60; i++) {
    const at = i / 60;
    const angle = Math.PI * (0.75 + at * 1.5);
    const color =
      at <= share && share > 0
        ? '#ff9a2e'
        : at >= from && at <= to
          ? '#3ddc97'
          : '#343a63';
    fill(
      color,
      Math.round(SCREEN.x - 1 + Math.cos(angle) * 14),
      Math.round(SCREEN.y - 1 + Math.sin(angle) * 14),
      2,
      2,
    );
  }
}

export interface Espresso {
  press(button: Button): void;
  update(): void;
  draw(): void;
  close(): void;
}

/**
 * Three presses, well timed, make a coffee. `done` gets the length of the shot;
 * `leave` runs if the player walks away with B.
 */
export function createEspresso(
  context: CartContext,
  { done, leave }: { done(seconds: number): void; leave(): void },
): Espresso {
  const { g, sound, ui } = context;
  const game = brew();
  const art = {
    bar: bar().toCanvas(),
    side: portafilter().toCanvas(),
    locked: locked().toCanvas(),
    tamper: tamper().toCanvas(),
    cup: stoneware().toCanvas(),
  };
  let tick = 0;

  const steps = (['Grind', 'Tamp', 'Pull'] as const).map((name) =>
    h('li', {}, name),
  );
  const caption = h('p', { class: 'brew-caption', 'aria-live': 'polite' });
  const root = h(
    'div',
    { class: 'brew' },
    h('ol', { class: 'brew-steps' }, ...steps),
    h('p', { class: 'brew-leave' }, 'B Leave'),
    caption,
  );
  root.addEventListener('click', () => act());
  ui.append(root);
  paint();

  function paint(): void {
    if (caption.textContent !== game.message)
      caption.textContent = game.message;
    root.classList.toggle('is-ready', game.ready);
    const at = { grind: 0, tamp: 1, lock: 2, pull: 2, done: 3 }[game.stage];
    steps.forEach((step, i) => {
      step.classList.toggle('is-done', i < at);
      step.classList.toggle('is-now', i === at);
    });
    root.dataset.stage = game.stage;
  }

  function act(): void {
    const seconds = Math.floor(game.value);
    const was = game.stage;
    const result = game.press();
    if (result === 'leave') return done(seconds);
    if (result === 'start') sound.play('select');
    if (result === 'miss') sound.play('error');
    if (result === 'good')
      sound.play(was === 'tamp' ? 'bounce' : was === 'pull' ? 'star' : 'point');
    paint();
  }

  const fill: Fill = (color, x, y, w, h) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };

  function drawScreen(): void {
    const { stage, value, running } = game;
    if (stage === 'tamp' || stage === 'lock') {
      // A spirit level: keep the bubble in the green.
      fill('#343a63', SCREEN.x - 11, SCREEN.y - 3, 22, 7);
      fill('#3ddc97', SCREEN.x - 4, SCREEN.y - 3, 8, 7);
      const bubble = stage === 'lock' ? 0 : value;
      fill('#ffffff', SCREEN.x - 2 + bubble * 8, SCREEN.y - 1, 4, 3);
      return;
    }
    const { from, to, max } = TARGET[stage === 'grind' ? 'grind' : 'pull'];
    gauge(fill, value / max, from / max, to / max);
    // Blinks while it waits for you to start.
    const lit = running || stage === 'done' || context.reducedMotion;
    if (lit || Math.floor(tick / 30) % 2 === 0)
      digits(fill, readout(stage, value), SCREEN.x, SCREEN.y - 5);
  }

  function drawGrinding(): void {
    const { value, running } = game;
    const shake = running && !context.reducedMotion ? tick % 2 : 0;
    const x = CHUTE.x - 18;
    // The mound rises over the rim as it fills.
    const mound = Math.min(7, value / 3);
    fill('#4a2c1a', x + 6, 85 - mound, 22, mound);
    fill('#6b4423', x + 10, 84 - mound, 14, mound > 0 ? 1 : 0);
    g.drawImage(art.side, x, 84 + shake);
    if (running)
      for (let i = 0; i < 6; i++)
        fill(
          i % 2 ? '#4a2c1a' : '#7a4a2c',
          CHUTE.x - 4 + ((i * 5 + tick) % 8),
          CHUTE.y - 2 + ((i * 3 + tick) % 7),
          1,
          2,
        );
  }

  function drawTamping(): void {
    const x = CHUTE.x - 18;
    g.drawImage(art.side, x, 106);
    // Tilt it a column at a time, so its pixels stay square to the screen.
    const lean = game.value * 0.32;
    for (let i = 0; i < art.tamper.width; i++)
      g.drawImage(
        art.tamper,
        i,
        0,
        1,
        art.tamper.height,
        x + 4 + i,
        80 + Math.round((i - 13) * lean),
        1,
        art.tamper.height,
      );
  }

  function drawLocking(): void {
    const { age } = game;
    const x = CHUTE.x - 18;
    // Press down, then carry the handle up to the machine.
    if (age < 12) {
      g.drawImage(art.side, x, 106);
      g.drawImage(art.tamper, x + 4, 80 + Math.min(4, age));
      return;
    }
    const t = Math.min(1, (age - 12) / (LOCK_FRAMES - 14));
    const ease = t * t * (3 - 2 * t);
    g.drawImage(
      art.side,
      Math.round(x + (141 - x) * ease),
      Math.round(106 + (49 - 106) * ease),
    );
  }

  function drawPull(): void {
    const { stage, value, running } = game;
    const full = stage === 'done';
    g.drawImage(art.cup, CUP.x, CUP.y);
    if (full || value > 8) {
      fill('#c98742', CUP.x + 3, CUP.y + 1, CUP.w - 6, 2);
      fill('#e6b26a', CUP.x + 6, CUP.y + 1, 6, 1);
    }
    // A few slow drops first, then a thin steady stream.
    if (running && value > 4) {
      const fall = CUP.y + 1 - SPOUT.y;
      if (value < 8)
        fill('#4a2414', SPOUT.x - 1, SPOUT.y + ((tick * 2) % fall), 2, 3);
      else {
        fill('#5c2f14', SPOUT.x - 1, SPOUT.y, 2, fall);
        fill('#b06a2e', SPOUT.x - 1, SPOUT.y + ((tick * 2) % (fall - 5)), 1, 5);
      }
    }
    g.drawImage(art.locked, 137, 50);
    if ((full || value > 12) && !context.reducedMotion)
      for (let i = 0; i < 3; i++) {
        const rise = (tick + i * 22) % 66;
        fill(
          `rgba(255,255,255,${(0.6 * (1 - rise / 66)).toFixed(2)})`,
          CUP.x + 6 + i * 5 + Math.sin(rise / 8) * 2,
          CUP.y - 2 - rise * 0.35,
          2,
          2,
        );
      }
  }

  return {
    press(button) {
      if (button === 'a' || button === 'start') act();
      else if (button === 'b' || button === 'select') {
        sound.play('back');
        leave();
      }
    },
    update() {
      tick++;
      const event = game.tick();
      if (event === 'locked') sound.play('insert');
      if (event === 'miss') sound.play('error');
      if (game.running && game.stage === 'grind' && tick % 4 === 0)
        sound.play('step');
      if (game.running && game.stage === 'pull' && tick % 8 === 0)
        sound.play('blip');
      paint();
    },
    draw() {
      const { stage, running } = game;
      g.drawImage(art.bar, 0, 0);
      drawScreen();
      // The first button on the deck glows while the water runs.
      if (stage === 'pull' && running) fill('#ff9a2e', 83, 32, 4, 2);
      if (stage !== 'tamp' && stage !== 'lock') g.drawImage(art.tamper, 83, 3);
      if (stage === 'pull' || stage === 'done') drawPull();
      else g.drawImage(art.cup, CUP.x, CUP.y);
      if (stage === 'grind') drawGrinding();
      else if (stage === 'tamp') drawTamping();
      else if (stage === 'lock') drawLocking();
    },
    close() {
      root.remove();
    },
  };
}
