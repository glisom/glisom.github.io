import { h } from '../dom';
import {
  makeBackdrop,
  paintBall,
  paintCourt,
  paintNet,
  paintPlayer,
  paintRing,
  paintShadow,
  type Look,
  type Pose,
} from '../tennis/render';
import {
  award,
  calls,
  freshScore,
  other,
  serviceCourt,
  spoken,
  type Side,
} from '../tennis/score';
import {
  COURT,
  GRAVITY,
  STEP,
  fly,
  inBox,
  inCourt,
  landing,
  launch,
  meet,
  shot,
  type Ball,
  type Spot,
  type Velocity,
} from '../tennis/world';
import type { Cart, CartContext, SoundName } from '../types';

const GAMES_TO_WIN = 2;
/** Frames a swing takes, and how many of them can meet the ball. */
const SWING = 16;
const WINDOW = 9;
/** How far your racket reaches: across, along the court, and up. */
const REACH = { x: 1.55, z: 1.5, y: 3 };
/** A computer player has to get this much nearer the ball than you do. */
const CLOSER = 0.7;
/** A ball this far to one side of the body is met in the middle of the strings. */
const SWEET = 0.5;
/** Your running speed, metres a second. */
const RUN = 6.6;

interface Skill {
  /** Running speed, metres a second. */
  pace: number;
  /** Frames before they react to a shot. */
  reaction: number;
  /** Shot speed, metres a second. */
  power: number;
  /** How far shots stray from where they were aimed, in metres. */
  stray: number;
  /** How often they hit away from the other player instead of back at them. */
  nerve: number;
  /** How far inside the lines they aim, in metres. */
  edge: number;
  /** How often a shot dies in the net. */
  nets: number;
  /** Serve quality from 0 to 1. */
  serve: number;
  /** How often a first serve misses. */
  faults: number;
}

interface Rival extends Skill {
  name: string;
  short: string;
  /** For the scoreboard. */
  tag: string;
  look: Look;
}

const GRANT: Look = {
  skin: '#f2c9a0',
  hair: '#5b3a1e',
  shirt: '#f4f1de',
  trim: '#5a4fb0',
  shorts: '#5a4fb0',
  racket: '#ffc93c',
};

const RIVALS: Rival[] = [
  {
    name: 'Rookie Rae',
    short: 'Rae',
    tag: 'RAE',
    look: {
      skin: '#e2b08a',
      hair: '#2b2d42',
      shirt: '#e04b3a',
      trim: '#a82f2f',
      shorts: '#ffffff',
      racket: '#4cc9f0',
      band: '#ffffff',
    },
    pace: 3.0,
    reaction: 20,
    power: 14.5,
    stray: 2.3,
    nerve: 0.3,
    edge: 1.7,
    nets: 0.06,
    serve: 0.3,
    faults: 0.25,
  },
  {
    name: 'Baseline Bo',
    short: 'Bo',
    tag: 'BO',
    look: {
      skin: '#c98d5e',
      hair: '#f1d27a',
      shirt: '#f28c28',
      trim: '#b8611a',
      shorts: '#1b1640',
      racket: '#f4f1de',
    },
    pace: 3.8,
    reaction: 12,
    power: 17,
    stray: 1.4,
    nerve: 0.6,
    edge: 1.2,
    nets: 0.03,
    serve: 0.6,
    faults: 0.15,
  },
  {
    name: 'Ace Avery',
    short: 'Avery',
    tag: 'ACE',
    look: {
      skin: '#8d5a3b',
      hair: '#16131f',
      shirt: '#22203a',
      trim: '#ffc93c',
      shorts: '#22203a',
      racket: '#ffc93c',
      band: '#ffc93c',
    },
    pace: 4.6,
    reaction: 6,
    power: 21,
    stray: 0.45,
    nerve: 0.85,
    edge: 0.8,
    nets: 0.01,
    serve: 0.85,
    faults: 0.08,
  },
];

const ROUNDS = ['Round 1', 'Semifinal', 'Final'];

/** Who plays your end in the rally that runs behind the title. */
const STAND_IN: Skill = {
  pace: 5.6,
  reaction: 10,
  power: 17,
  stray: 1.1,
  nerve: 0.6,
  edge: 1.2,
  nets: 0.02,
  serve: 0.6,
  faults: 0.1,
};

interface Actor {
  side: Side;
  x: number;
  z: number;
  /** 0 to 1 through a running stride; -1 when standing. */
  stride: number;
  moving: boolean;
  /** Frames since the swing began; -1 while the racket is at rest. */
  swing: number;
  stroke: 'drive' | 'lob' | 'serve';
  /** Which side of the body the racket is on. */
  hand: 1 | -1;
  tossing: boolean;
  /** Frames left of celebrating (above zero) or sulking (below). */
  mood: number;
  /** Where a computer-run player is heading. */
  goal: Spot | null;
  /** Frames until a computer-run player reacts to the last shot. */
  wait: number;
}

const actor = (side: Side): Actor => ({
  side,
  x: 0,
  z: 0,
  stride: -1,
  moving: false,
  swing: -1,
  stroke: 'drive',
  hand: 1,
  tossing: false,
  mood: 0,
  goal: null,
  wait: 0,
});

/** The way a player hits: you toward the far end, your opponent back at you. */
const dir = (side: Side): 1 | -1 => (side === 'you' ? 1 : -1);
const wobble = (by: number) => (Math.random() * 2 - 1) * by;
const lerp = (from: number, to: number, part: number) =>
  from + (to - from) * part;

type Phase = 'serve' | 'toss' | 'rally' | 'call';

/**
 * A tennis match seen from behind your baseline. The court is a real 3D
 * space: the ball has height, casts a shadow, and has to clear the net and
 * land inside the lines. Beat three opponents to win the Grant Slam.
 */
export function createTennis(): Cart {
  let context: CartContext;
  let backdrop: HTMLCanvasElement;
  let screen: 'title' | 'card' | 'play' = 'title';
  let phase: Phase = 'serve';
  let paused = false;
  let tick = 0;
  let wait = 0;
  let after: () => void = () => {};
  let onCard: () => void = () => {};
  let round = 0;
  let rally = 0;
  let faults = 0;
  let pan = 0;
  let shake = 0;
  let cheer = 0;
  /** Which half of the receiver's end a serve must land in. */
  let serveHalf: 1 | -1 = 1;
  /** Where the ball coming at you will land. */
  let mark: Spot | null = null;
  let puff: (Spot & { age: number }) | null = null;
  let score = freshScore();
  let said: [string, string] = ['', ''];

  const you = actor('you');
  const cpu = actor('cpu');
  const ball: Ball & {
    live: boolean;
    hitter: Side;
    bounces: number;
    serve: boolean;
  } = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    live: false,
    hitter: 'you',
    bounces: 0,
    serve: false,
  };

  let board: HTMLElement;
  let banner: HTMLElement;
  let card: HTMLElement;
  let title: HTMLElement;
  const cells = {} as Record<
    Side,
    {
      row: HTMLElement;
      name: HTMLElement;
      games: HTMLElement;
      points: HTMLElement;
    }
  >;

  /** The title screen plays a rally of its own, with no score and no sound. */
  const demo = () => screen === 'title';
  const computer = (side: Side) => demo() || side === 'cpu';
  const who = (side: Side) => (side === 'you' ? you : cpu);
  const rival = () => RIVALS[round]!;
  const skill = (side: Side): Skill =>
    demo() ? (side === 'you' ? STAND_IN : RIVALS[1]!) : rival();
  const name = (side: Side) => (side === 'you' ? 'You' : rival().short);
  const lookOf = (side: Side): Look =>
    side === 'you' ? GRANT : (demo() ? RIVALS[1]! : rival()).look;
  const play = (sound: SoundName) => {
    if (!demo()) context.sound.play(sound);
  };

  function show(main: string, hint: string): void {
    banner.replaceChildren(main, hint ? h('small', {}, hint) : '');
    banner.hidden = !main && !hint;
  }

  function say(main: string, hint = ''): void {
    if (demo()) return;
    said = [main, hint];
    show(main, hint);
  }

  function paintBoard(): void {
    const call = calls(score);
    for (const side of ['you', 'cpu'] as const) {
      const cell = cells[side];
      cell.row.classList.toggle('is-serving', score.server === side);
      cell.name.textContent = side === 'you' ? 'YOU' : rival().tag;
      cell.games.textContent = String(score.games[side]);
      cell.points.textContent = call[side];
    }
  }

  // ----- serving ----------------------------------------------------------

  /** The ball waits in the server's free hand. */
  function holdBall(): void {
    const server = who(score.server);
    ball.x = server.x - server.hand * 0.5;
    ball.y = 1;
    ball.z = server.z;
    ball.vx = ball.vy = ball.vz = 0;
  }

  function toServe(lead = ''): void {
    phase = 'serve';
    rally = 0;
    mark = null;
    ball.live = false;
    ball.serve = false;
    const server = who(score.server);
    const receiver = who(other(score.server));
    const toward = dir(score.server);
    const court = serviceCourt(score);
    for (const player of [you, cpu])
      Object.assign(player, actor(player.side), { x: 0, z: 0 });
    // Facing down the court, a player's right is +x for you and -x for them.
    server.x = court * toward * 1.3;
    server.z = -toward * (COURT.length + 0.5);
    receiver.x = -court * toward * 2.9;
    receiver.z = toward * (COURT.length + 0.6);
    serveHalf = (-court * toward) as 1 | -1;
    wait = 70;
    holdBall();
    const prompt =
      score.server === 'you'
        ? `${faults ? 'Second serve. ' : ''}A: toss the ball`
        : `${rival().short} to serve`;
    say(lead + spoken(score, { you: 'You', cpu: rival().short }), prompt);
  }

  function toss(): void {
    const server = who(score.server);
    phase = 'toss';
    server.tossing = true;
    server.moving = false;
    ball.y = 1.6;
    ball.z = server.z + dir(score.server) * 0.2;
    ball.vy = 5.9;
    // A computer server swings a little before or after the top of the toss.
    wait = Math.random();
    if (score.server === 'you') say(said[0], 'A again at the top');
  }

  /**
   * Hit the serve. `quality` from 0 to 1 sets its pace and accuracy, and
   * `aim` from -1 to 1 moves it across the service box.
   */
  function serve(
    quality: number,
    aim: number,
    miss: 'net' | 'long' | null = null,
  ): void {
    const side = score.server;
    const server = who(side);
    const toward = dir(side);
    server.tossing = false;
    server.swing = 0;
    server.stroke = 'serve';
    ball.x = server.x + server.hand * 0.2;
    ball.y = Math.min(2.9, Math.max(2.3, ball.y));
    ball.z = server.z + toward * 0.3;
    const stray = 0.7 - 0.5 * quality;
    const to = {
      x:
        (serveHalf * COURT.width) / 2 +
        aim * (COURT.width / 2 - 0.6) +
        wobble(stray),
      z:
        toward * (COURT.service - 1 + (miss === 'long' ? 2.2 : 0)) +
        wobble(stray * 0.8),
    };
    phase = 'rally';
    say('');
    if (miss === 'net')
      send(side, launch(ball, { x: to.x / 2, z: toward * 0.7 }, 0.5));
    else send(side, shot(ball, to, 1.02 - 0.38 * quality));
    ball.serve = true;
  }

  // ----- shots ------------------------------------------------------------

  function send(side: Side, velocity: Velocity): void {
    Object.assign(ball, velocity);
    ball.hitter = side;
    ball.bounces = 0;
    ball.live = true;
    ball.serve = false;
    rally++;
    const foe = who(other(side));
    foe.goal = null;
    foe.wait = skill(other(side)).reaction + Math.floor(Math.random() * 6);
    mark = !demo() && side === 'cpu' ? landing(ball) : null;
    play('hit');
  }

  function strike(side: Side, to: Spot, time: number): void {
    ball.y = Math.max(0.35, ball.y);
    send(side, shot(ball, to, time));
  }

  /** Can this player's racket get to the ball right now? */
  function canHit(side: Side): boolean {
    const player = who(side);
    return (
      ball.live &&
      ball.hitter !== side &&
      // A serve has to bounce before it can be returned.
      !(ball.serve && ball.bounces === 0) &&
      ball.z * dir(side) < 0.6 &&
      Math.abs(ball.x - player.x) < REACH.x * span(side) &&
      Math.abs(ball.z - player.z) < REACH.z * span(side) &&
      ball.y < REACH.y
    );
  }

  /** How much of the full reach this player has. */
  const span = (side: Side) => (computer(side) ? CLOSER : 1);

  /** How far the player is stretching for the ball: 0 for a clean hit, to 1. */
  function stretch(player: Actor): number {
    const reach = span(player.side);
    const across = Math.max(0, Math.abs(ball.x - player.x) - SWEET);
    return Math.min(
      1,
      Math.hypot(
        across / (REACH.x * reach - SWEET),
        (ball.z - player.z) / (REACH.z * reach),
      ),
    );
  }

  /**
   * Your shot. The d-pad aims it. A ball met in the middle of your reach goes
   * faster and straighter than one you had to stretch for.
   */
  function playerShot(): void {
    const { held } = context;
    const across = held('left') ? -1 : held('right') ? 1 : 0;
    const along = held('up') ? 1 : held('down') ? -1 : 0;
    const off = stretch(you);
    const stray = 0.2 + 1.1 * off * off;
    const lob = you.stroke === 'lob';
    const drop = lob && along < 0;
    const to = drop
      ? { x: across * 2.6, z: 2.4 }
      : {
          x: across * (COURT.width - 1.2),
          z: COURT.length - (along > 0 ? 1.2 : along < 0 ? 5 : 2.8),
        };
    to.x += wobble(stray);
    to.z += wobble(stray * 1.2);
    const far = Math.hypot(to.x - ball.x, to.z - ball.z);
    // A high ball can be smashed.
    const pace = ball.y > 1.9 ? 28 : 17.5 + 7 * (1 - off) ** 2;
    you.hand = ball.x >= you.x ? 1 : -1;
    strike('you', to, drop ? 1.25 : lob ? 2.15 : far / pace);
  }

  function computerShot(player: Actor, level: Skill): void {
    const toward = dir(player.side);
    const foe = who(other(player.side));
    const wide = Math.random() < level.nerve;
    // Made to stretch, they hit softer and less accurately. Long rallies
    // wear them down too, the weaker players soonest.
    const off = stretch(player);
    const tired = Math.min(rally, 14);
    const stray = level.stray * (1 + tired * 0.05) + off * off;
    const to = {
      x:
        (wide
          ? -Math.sign(foe.x || Math.random() - 0.5) *
            (COURT.width - level.edge)
          : (Math.random() - 0.5) * 3.5) + wobble(stray),
      z:
        toward * (COURT.length - level.edge - 0.3 - Math.random() * 2.6) +
        wobble(stray * 1.3),
    };
    // Someone standing at the net gets the ball over their head.
    const lob = Math.abs(foe.z) < 4.5 && Math.random() < 0.65;
    const far = Math.hypot(to.x - ball.x, to.z - ball.z);
    player.hand = ball.x >= player.x ? 1 : -1;
    player.swing = 4;
    player.stroke = lob ? 'lob' : 'drive';
    if (Math.random() < level.nets * (1 + tired * 0.15) + off * 0.04) {
      ball.y = Math.max(0.35, ball.y);
      return send(
        player.side,
        launch(ball, { x: to.x * 0.6, z: toward * 0.8 }, 0.6),
      );
    }
    const pace = (level.power + Math.min(3, rally * 0.2)) * (1 - 0.3 * off);
    strike(player.side, to, lob ? 2.2 : Math.max(0.7, far / pace));
  }

  // ----- points -----------------------------------------------------------

  function endPoint(winner: Side, call: string): void {
    ball.live = false;
    mark = null;
    faults = 0;
    who(winner).mood = 100;
    who(other(winner)).mood = -100;
    phase = 'call';
    wait = 110;
    const outcome = award(score, winner, demo() ? 99 : GAMES_TO_WIN);
    cheer = demo() || winner === 'you' ? 80 : 0;
    after =
      outcome === 'match'
        ? () => finish(winner)
        : () => toServe(outcome === 'game' ? `Game ${name(winner)}. ` : '');
    if (demo()) return;
    paintBoard();
    play(winner === 'you' ? 'point' : 'lose');
    if (winner === 'you') play('cheer');
    const whose = winner === 'you' ? 'Your point' : `${name(winner)}'s point`;
    if (call) say(call, whose);
    else say(whose);
  }

  function fault(call: string): void {
    ball.live = false;
    mark = null;
    if (faults) return endPoint(other(score.server), 'Double fault');
    faults = 1;
    phase = 'call';
    wait = 75;
    play('call');
    say(call, 'Second serve');
    after = () => toServe();
  }

  /** Fly the ball, and decide the point when it lands or finds the net. */
  function flight(): void {
    const bump = fly(ball);
    if (ball.z > COURT.wall - 0.3 && ball.vz > 0) {
      ball.z = COURT.wall - 0.3;
      ball.vz *= -0.3;
    }
    if (bump === 'net') {
      shake = 24;
      play('bounce');
      if (!ball.live) return;
      if (ball.serve) return fault('Net');
      play('call');
      return endPoint(other(ball.hitter), 'Net');
    }
    const rolling = ball.y === 0 && ball.vy === 0;
    if (bump === 'bounce') {
      play('bounce');
      puff = { x: ball.x, z: ball.z, age: 0 };
    } else if (!rolling) return;
    if (!ball.live) return;

    ball.bounces++;
    if (ball.bounces > 1 || rolling)
      return endPoint(ball.hitter, ball.serve ? 'Ace' : '');
    const toward = dir(ball.hitter);
    if (ball.serve ? inBox(ball, toward, serveHalf) : inCourt(ball, toward)) {
      mark = null;
      return;
    }
    if (ball.serve) return fault('Fault');
    play('call');
    endPoint(other(ball.hitter), 'Out');
  }

  // ----- players ----------------------------------------------------------

  function stride(player: Actor): void {
    player.stride = player.moving
      ? ((player.stride < 0 ? 0 : player.stride) + STEP * 2.8) % 1
      : -1;
  }

  /** Your player follows the d-pad, and plants their feet to swing. */
  function steer(): void {
    const { held } = context;
    let across = Number(held('right')) - Number(held('left'));
    let along = Number(held('up')) - Number(held('down'));
    const serving =
      score.server === 'you' && (phase === 'serve' || phase === 'toss');
    if (serving) along = 0;
    if ((serving && phase === 'toss') || (you.swing >= 0 && you.swing < 12))
      across = along = 0;
    const run = RUN * STEP * (across && along ? Math.SQRT1_2 : 1);
    you.x = Math.max(-8.6, Math.min(8.6, you.x + across * run));
    you.z = Math.max(
      -(COURT.length + 2.3),
      Math.min(-0.9, you.z + along * run),
    );
    // A server stays behind the baseline, on their side of the centre mark.
    if (serving)
      you.x =
        (Math.sign(you.x) || 1) *
        Math.max(0.35, Math.min(COURT.width - 0.2, Math.abs(you.x)));
    you.moving = across !== 0 || along !== 0;
    stride(you);
  }

  /** A computer-run player: read the shot, run to it, hit it back. */
  function think(player: Actor): void {
    const level = skill(player.side);
    const toward = dir(player.side);
    const incoming = ball.live && ball.hitter !== player.side;
    let goal: Spot | null = null;
    if (incoming) {
      if (player.wait > 0) player.wait--;
      else if (!player.goal) {
        const spot = meet(ball, 1, ball.bounces > 0);
        // Stay on their own end, with the ball a racket's length to one side.
        const deep = Math.min(
          COURT.length + 3.6,
          Math.max(1.2, -spot.z * toward),
        );
        player.goal = {
          x: spot.x - Math.sign(spot.x - player.x) * SWEET,
          z: -toward * deep,
        };
      }
      goal = player.goal;
    } else if (ball.live) goal = { x: 0, z: -toward * (COURT.length + 0.3) };

    const dx = goal ? goal.x - player.x : 0;
    const dz = goal ? goal.z - player.z : 0;
    const far = Math.hypot(dx, dz);
    player.moving = far > 0.15;
    if (player.moving) {
      const step = Math.min(far, level.pace * STEP);
      player.x += (dx / far) * step;
      player.z += (dz / far) * step;
    }
    stride(player);

    // They wait for the ball to come back down after its bounce.
    if (
      incoming &&
      player.swing < 0 &&
      ball.bounces > 0 &&
      ball.vy < 0 &&
      ball.y < 1.35 &&
      canHit(player.side)
    )
      computerShot(player, level);
  }

  /** The camera slides with you, so near things move more than far ones. */
  function follow(): void {
    if (context.reducedMotion) return;
    const want = demo()
      ? ball.x * 0.3
      : you.x * 0.5 + (ball.live ? ball.x * 0.1 : 0);
    pan += (Math.max(-3.4, Math.min(3.4, want)) - pan) * 0.07;
  }

  function poseOf(player: Actor): Pose {
    const away = player.side === 'you';
    const part = player.swing < 0 ? -1 : Math.min(1, player.swing / SWING);
    const near =
      ball.live &&
      ball.hitter !== player.side &&
      Math.abs(ball.z - player.z) < 4;
    // Angles are for a racket on the right; the left hand mirrors them.
    let racket = 55;
    if (player.tossing) racket = -70;
    else if (part >= 0 && player.stroke === 'serve')
      racket =
        part < 0.35
          ? lerp(250, 90, part / 0.35)
          : lerp(90, 175, (part - 0.35) / 0.65);
    else if (part >= 0) {
      const eased = 1 - (1 - part) ** 2;
      racket = away ? lerp(-60, 150, eased) : lerp(60, -150, eased);
    } else if (near) racket = away ? -60 : 60;
    return {
      away,
      stride: player.stride,
      hand: player.hand,
      racket: player.hand > 0 ? racket : 180 - racket,
      reach: player.tossing,
      hop: player.mood > 0 ? Math.round(Math.abs(Math.sin(tick / 5)) * 3) : 0,
    };
  }

  // ----- screens ----------------------------------------------------------

  function open(
    heading: string,
    line: string,
    hint: string,
    then: () => void,
  ): void {
    screen = 'card';
    card.replaceChildren(
      h('strong', {}, heading),
      h('span', {}, line),
      h('small', {}, hint),
    );
    card.hidden = false;
    onCard = () => {
      card.hidden = true;
      then();
    };
  }

  function intro(): void {
    open(
      ROUNDS[round]!,
      `You vs ${rival().name}`,
      `First to ${GAMES_TO_WIN} games. A: play`,
      startMatch,
    );
  }

  function startMatch(): void {
    screen = 'play';
    paused = false;
    score = freshScore(round % 2 ? 'cpu' : 'you');
    faults = 0;
    cheer = 0;
    board.hidden = false;
    paintBoard();
    context.sound.play('select');
    toServe();
  }

  function finish(winner: Side): void {
    board.hidden = true;
    say('');
    if (winner === 'cpu')
      return open(
        `${rival().name} wins`,
        'One more go?',
        'A: rematch',
        startMatch,
      );
    play('win');
    if (round === RIVALS.length - 1)
      return open(
        'Grant Slam!',
        'You won the whole tournament.',
        'A: play again',
        () => {
          round = 0;
          intro();
        },
      );
    open(
      `You beat ${rival().name}`,
      `${ROUNDS[round + 1]} next.`,
      'A: continue',
      () => {
        round++;
        intro();
      },
    );
  }

  function begin(): void {
    if (screen !== 'title') return;
    title.hidden = true;
    round = 0;
    pan = 0;
    intro();
    context.sound.play('select');
  }

  function pause(): void {
    paused = !paused;
    if (paused) show('Paused', 'Start: carry on');
    else show(...said);
  }

  return {
    start(next) {
      context = next;
      const { ui } = context;
      ui.classList.add('screen-tennis');
      backdrop = makeBackdrop();

      const row = (side: Side) => {
        const cell = {
          name: h('span', { class: 'tennis-name' }),
          games: h('b', {}),
          points: h('span', { class: 'tennis-points' }),
        };
        const element = h(
          'span',
          { class: 'tennis-row' },
          cell.name,
          cell.games,
          cell.points,
        );
        cells[side] = { row: element, ...cell };
        return element;
      };
      // The banner speaks the score; the board is the same thing to look at.
      board = h(
        'div',
        { class: 'tennis-board', hidden: '', 'aria-hidden': 'true' },
        row('you'),
        row('cpu'),
      );
      banner = h('p', { class: 'tennis-banner', role: 'status', hidden: '' });
      card = h('button', { class: 'tennis-card', type: 'button', hidden: '' });
      card.addEventListener('click', () => onCard());
      title = h(
        'button',
        { class: 'tennis-title', type: 'button' },
        h('span', { class: 'tennis-logo' }, 'Grant Slam', h('i', {}, 'Tennis')),
        h(
          'span',
          { class: 'tennis-tag' },
          'D-pad runs and aims. A swings, B lobs. Win three rounds.',
        ),
        h('span', { class: 'lcd-blink' }, 'Press Start'),
      );
      title.addEventListener('click', begin);
      ui.append(board, banner, card, title);
      toServe();
    },

    stop() {},

    press(button, repeat) {
      if (repeat) return;
      if (screen === 'title') {
        if (button === 'start' || button === 'a') begin();
        else if (button === 'b') context.quit();
        return;
      }
      if (button === 'select') return context.quit();
      if (screen === 'card') {
        if (button === 'a' || button === 'start') onCard();
        return;
      }
      if (button === 'start') return pause();
      if (paused || (button !== 'a' && button !== 'b')) return;

      if (score.server === 'you' && phase === 'serve') {
        if (button === 'a') toss();
        return;
      }
      if (score.server === 'you' && phase === 'toss') {
        if (button !== 'a') return;
        // Swing too late and the ball is too low to clear the net.
        if (ball.y < 2) return serve(0, 0, 'net');
        const aim = context.held('left')
          ? -0.9
          : context.held('right')
            ? 0.9
            : 0;
        return serve(Math.min(1, (ball.y - 2) / 1.25), aim);
      }
      if (phase !== 'rally' || (you.swing >= 0 && you.swing < 12)) return;
      you.swing = 0;
      you.stroke = button === 'a' ? 'drive' : 'lob';
      if (ball.live && ball.hitter === 'cpu')
        you.hand = ball.x >= you.x ? 1 : -1;
    },

    update() {
      tick++;
      if (paused || screen === 'card') return;
      // With motion turned down, the title shows a still court.
      if (demo() && context.reducedMotion) return;
      if (shake > 0) shake--;
      if (cheer > 0) cheer--;
      if (puff && ++puff.age > 14) puff = null;
      for (const player of [you, cpu]) {
        if (player.swing >= 0 && ++player.swing > SWING + 6) player.swing = -1;
        player.mood -= Math.sign(player.mood);
      }

      if (computer('you')) think(you);
      else steer();
      think(cpu);
      follow();

      if (phase === 'serve') {
        holdBall();
        if (computer(score.server) && --wait <= 0) toss();
        return;
      }
      if (phase === 'toss') {
        ball.vy -= GRAVITY * STEP;
        ball.y += ball.vy * STEP;
        if (computer(score.server)) {
          if (ball.vy > 1.2 - wait * 1.6) return;
          const level = skill(score.server);
          const miss =
            !faults && Math.random() < level.faults
              ? Math.random() < 0.5
                ? 'net'
                : 'long'
              : null;
          serve(level.serve + wobble(0.1), wobble(0.9), miss);
        } else if (ball.vy < 0 && ball.y < 1.3) {
          // Left alone, the toss is caught and can be tried again.
          you.tossing = false;
          phase = 'serve';
          say(said[0], 'A: toss the ball');
        }
        return;
      }

      flight();
      if (phase === 'call') {
        if (--wait <= 0) after();
        return;
      }
      if (
        !computer('you') &&
        you.swing >= 0 &&
        you.swing <= WINDOW &&
        canHit('you')
      )
        playerShot();
    },

    draw() {
      const { g } = context;
      paintCourt(g, backdrop, pan, cheer > 0 && (tick >> 3) % 2 === 0);
      if (phase !== 'serve') paintShadow(g, ball, pan);
      if (mark) paintRing(g, mark, pan, tick % 16 < 8 ? '#ffffff' : '#d7f037');
      if (puff)
        paintRing(g, puff, pan, 'rgba(255, 255, 255, 0.7)', puff.age / 14);

      // Furthest first, so nearer things cover what is behind them.
      const things = [
        {
          z: cpu.z,
          paint: () =>
            paintPlayer(g, cpu.x, cpu.z, pan, lookOf('cpu'), poseOf(cpu)),
        },
        {
          z: you.z,
          paint: () =>
            paintPlayer(g, you.x, you.z, pan, lookOf('you'), poseOf(you)),
        },
        { z: 0, paint: () => paintNet(g, pan, shake) },
        { z: ball.z, paint: () => paintBall(g, ball, pan) },
      ].sort((a, b) => b.z - a.z);
      for (const thing of things) thing.paint();
    },
  };
}
