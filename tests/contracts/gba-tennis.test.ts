import { describe, expect, it } from 'vitest';
import {
  award,
  calls,
  freshScore,
  serviceCourt,
  spoken,
  type Score,
  type Side,
} from '../../src/gba/tennis/score';
import {
  COURT,
  STEP,
  clearance,
  depthOfRow,
  fly,
  inBox,
  inCourt,
  landing,
  launch,
  meet,
  netHeight,
  project,
  shot,
  type Ball,
  type Bump,
} from '../../src/gba/tennis/world';

const NAMES = { you: 'You', cpu: 'Rae' };

/** Award a run of points: y for you, c for the computer. */
function play(score: Score, points: string, gamesToWin = 2) {
  let outcome = 'point';
  for (const point of points) {
    const side: Side = point === 'y' ? 'you' : 'cpu';
    outcome = award(score, side, gamesToWin);
  }
  return outcome;
}

/** Fly a ball until it bounces or finds the net. */
function untilBump(ball: Ball): Bump {
  for (let frame = 0; frame < 600; frame++) {
    const bump = fly(ball);
    if (bump) return bump;
  }
  return null;
}

describe('tennis scoring', () => {
  it('counts points as love, 15, 30 and 40', () => {
    const score = freshScore();
    expect(calls(score)).toEqual({ you: '0', cpu: '0' });
    expect(spoken(score, NAMES)).toBe('Love all');
    play(score, 'y');
    expect(calls(score)).toEqual({ you: '15', cpu: '0' });
    play(score, 'yc');
    expect(calls(score)).toEqual({ you: '30', cpu: '15' });
    play(score, 'y');
    expect(calls(score)).toEqual({ you: '40', cpu: '15' });
  });

  it('wins a game on the fourth point and passes the serve across', () => {
    const score = freshScore('you');
    expect(play(score, 'yyy')).toBe('point');
    expect(play(score, 'y')).toBe('game');
    expect(score.games).toEqual({ you: 1, cpu: 0 });
    expect(score.points).toEqual({ you: 0, cpu: 0 });
    expect(score.server).toBe('cpu');
  });

  it('needs two clear points from deuce', () => {
    const score = freshScore();
    play(score, 'yyyccc');
    expect(spoken(score, NAMES)).toBe('Deuce');
    expect(calls(score)).toEqual({ you: '40', cpu: '40' });

    expect(play(score, 'c')).toBe('point');
    expect(spoken(score, NAMES)).toBe('Advantage Rae');
    expect(calls(score)).toEqual({ you: '', cpu: 'Ad' });

    expect(play(score, 'y')).toBe('point');
    expect(spoken(score, NAMES)).toBe('Deuce');

    expect(play(score, 'y')).toBe('point');
    expect(spoken(score, NAMES)).toBe('Advantage You');
    expect(play(score, 'y')).toBe('game');
  });

  it('ends the match when one side has enough games', () => {
    const score = freshScore();
    expect(play(score, 'yyyy')).toBe('game');
    expect(play(score, 'cccc')).toBe('game');
    expect(play(score, 'yyyy')).toBe('match');
    expect(score.games).toEqual({ you: 2, cpu: 1 });
  });

  it("says the server's score first", () => {
    const score = freshScore('cpu');
    play(score, 'yyc');
    expect(spoken(score, NAMES)).toBe('15-30');
    score.server = 'you';
    expect(spoken(score, NAMES)).toBe('30-15');
  });

  it('serves from the right, then the left, and back again', () => {
    const score = freshScore();
    expect(serviceCourt(score)).toBe(1);
    play(score, 'y');
    expect(serviceCourt(score)).toBe(-1);
    play(score, 'c');
    expect(serviceCourt(score)).toBe(1);
  });
});

describe('tennis camera', () => {
  it('keeps the whole court on the 240 by 160 screen', () => {
    for (const x of [-COURT.width, COURT.width])
      for (const z of [-COURT.length, COURT.length]) {
        const corner = project(x, 0, z);
        expect(corner.sx).toBeGreaterThan(0);
        expect(corner.sx).toBeLessThan(240);
        expect(corner.sy).toBeGreaterThan(0);
        expect(corner.sy).toBeLessThan(160);
      }
  });

  it('draws far things higher up and smaller', () => {
    const near = project(COURT.width, 0, -COURT.length);
    const far = project(COURT.width, 0, COURT.length);
    expect(project(0, 0, 0).sx).toBe(120);
    expect(near.sy).toBeGreaterThan(far.sy);
    expect(near.sx).toBeGreaterThan(far.sx);
    expect(near.scale).toBeGreaterThan(far.scale);
    expect(project(0, 1, 0).sy).toBeLessThan(project(0, 0, 0).sy);
  });

  it('finds the court depth behind a screen row', () => {
    for (const z of [-COURT.length, -3, 0, 6, COURT.length])
      expect(depthOfRow(project(0, 0, z).sy)).toBeCloseTo(z, 6);
  });

  it('slides near things further than far things when it pans', () => {
    const shift = (z: number) => project(0, 0, z).sx - project(0, 0, z, 1).sx;
    expect(shift(-COURT.length)).toBeGreaterThan(shift(COURT.length));
    expect(shift(COURT.length)).toBeGreaterThan(0);
  });
});

describe('tennis ball flight', () => {
  const baseline = { x: 0, y: 1, z: -COURT.length };

  it('lands a shot where it was aimed', () => {
    const to = { x: 2, z: 8 };
    const ball: Ball = { ...baseline, ...launch(baseline, to, 1.2) };
    const predicted = landing(ball);
    expect(predicted.x).toBeCloseTo(to.x, 6);
    expect(predicted.z).toBeCloseTo(to.z, 6);
    expect(predicted.time).toBeCloseTo(1.2, 6);

    expect(untilBump(ball)).toBe('bounce');
    expect(Math.abs(ball.x - to.x)).toBeLessThan(0.3);
    expect(Math.abs(ball.z - to.z)).toBeLessThan(0.5);
    expect(inCourt(ball, 1)).toBe(true);
  });

  it('stops a ball that is hit too low at the net', () => {
    const low = launch(baseline, { x: 0, z: 1 }, 0.5);
    expect(clearance(baseline, low)).toBeLessThan(0);
    const ball: Ball = { ...baseline, ...low };
    expect(untilBump(ball)).toBe('net');
    // It drops on the side it came from.
    expect(ball.z).toBeLessThan(0);
  });

  it('floats a shot that would have found the net', () => {
    const to = { x: 0, z: 9 };
    expect(clearance(baseline, launch(baseline, to, 0.6))).toBeLessThan(0.22);
    const lifted = shot(baseline, to, 0.6);
    expect(clearance(baseline, lifted)).toBeGreaterThanOrEqual(0.22);

    const ball: Ball = { ...baseline, ...lifted };
    expect(untilBump(ball)).toBe('bounce');
    expect(inCourt(ball, 1)).toBe(true);
  });

  it('leaves a shot alone when it already clears the net', () => {
    const to = { x: 1, z: 7 };
    expect(shot(baseline, to, 1.4)).toEqual(launch(baseline, to, 1.4));
  });

  it('bounces lower each time', () => {
    const ball: Ball = { x: 0, y: 2, z: 5, vx: 0, vy: 0, vz: 0 };
    expect(untilBump(ball)).toBe('bounce');
    let top = 0;
    while (ball.vy > 0) {
      fly(ball);
      top = Math.max(top, ball.y);
    }
    expect(top).toBeGreaterThan(0.8);
    expect(top).toBeLessThan(1.2);
  });

  it('lets a ball that lands softly roll instead of bouncing', () => {
    const ball: Ball = { x: 0, y: 0.02, z: 5, vx: 0, vy: -0.5, vz: 2 };
    expect(untilBump(ball)).toBeNull();
    expect(ball.y).toBe(0);
    expect(ball.vy).toBe(0);
  });

  it('hangs the net lowest in the middle', () => {
    expect(netHeight(0)).toBe(COURT.netCentre);
    expect(netHeight(COURT.post)).toBe(COURT.netPost);
    expect(netHeight(-2)).toBeGreaterThan(netHeight(0));
    expect(netHeight(-2)).toBe(netHeight(2));
  });

  it('sends a player behind the bounce to meet the ball', () => {
    const from = { x: 0, y: 1, z: COURT.length };
    const ball: Ball = { ...from, ...launch(from, { x: 1, z: -8 }, 1.1) };
    const bounce = landing(ball);
    const spot = meet(ball);
    expect(spot.z).toBeLessThan(bounce.z);
    expect(spot.frames * STEP).toBeGreaterThan(bounce.time);
    // Once the ball has bounced, the answer is somewhere before the next one.
    untilBump(ball);
    expect(meet(ball, 1, true).z).toBeLessThan(ball.z);
  });
});

describe('tennis lines', () => {
  it('calls a ball on the line in and one past it out', () => {
    expect(inCourt({ x: COURT.width, z: COURT.length }, 1)).toBe(true);
    expect(inCourt({ x: COURT.width + 0.2, z: 5 }, 1)).toBe(false);
    expect(inCourt({ x: 0, z: COURT.length + 0.2 }, 1)).toBe(false);
  });

  it('only counts the end the ball was hit toward', () => {
    expect(inCourt({ x: 0, z: -4 }, 1)).toBe(false);
    expect(inCourt({ x: 0, z: -4 }, -1)).toBe(true);
  });

  it('wants a serve in the right box, short of the service line', () => {
    expect(inBox({ x: 2, z: 4 }, 1, 1)).toBe(true);
    expect(inBox({ x: -2, z: 4 }, 1, 1)).toBe(false);
    expect(inBox({ x: -2, z: 4 }, 1, -1)).toBe(true);
    expect(inBox({ x: 2, z: COURT.service + 0.3 }, 1, 1)).toBe(false);
    expect(inBox({ x: -2, z: -4 }, -1, -1)).toBe(true);
  });
});
