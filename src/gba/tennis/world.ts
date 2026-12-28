/*
 * The tennis court as a small 3D world. Distances are metres and time is
 * seconds. x runs across the court, y is height, and z runs along it: the net
 * is at z = 0, you play the negative side and your opponent the positive one.
 */

export const COURT = {
  /** Net to baseline. */
  length: 11.885,
  /** Centre line to singles sideline. */
  width: 4.115,
  /** Net to service line. */
  service: 6.4,
  /** Centre line to net post. */
  post: 5.03,
  netCentre: 0.914,
  netPost: 1.07,
  /** Where the paved surround stops, across and along. */
  apronWidth: 9.8,
  /** The wall behind the far baseline. */
  wall: 17.4,
  wallHeight: 1.8,
} as const;

export const GRAVITY = 9.8;
/** The console runs game logic 60 times a second. */
export const STEP = 1 / 60;

/**
 * The camera sits high behind your baseline, looking down the court. It is a
 * pinhole with a long lens, so the far baseline is a little over half as wide
 * as the near one, as it would be from the back of a stand.
 */
export const VIEW = {
  focal: 652,
  eye: 10.4,
  /** Camera to net. */
  back: COURT.length + 30.5,
  /** The screen row where the ground would meet the sky; it is above the screen. */
  horizon: -79.3,
  centre: 120,
} as const;

export interface Point {
  sx: number;
  sy: number;
  /** Screen pixels per metre at this depth. */
  scale: number;
}

/** World to screen. `pan` is how far the camera has slid sideways. */
export function project(x: number, y: number, z: number, pan = 0): Point {
  const scale = VIEW.focal / (z + VIEW.back);
  return {
    sx: VIEW.centre + (x - pan) * scale,
    sy: VIEW.horizon + (VIEW.eye - y) * scale,
    scale,
  };
}

/** How far along the court the ground is on a given screen row. */
export function depthOfRow(sy: number): number {
  return (VIEW.focal * VIEW.eye) / (sy - VIEW.horizon) - VIEW.back;
}

export interface Spot {
  x: number;
  z: number;
}

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** The net sags: lowest at the centre strap, highest at the posts. */
export function netHeight(x: number): number {
  const along = Math.min(1, Math.abs(x) / COURT.post);
  return COURT.netCentre + (COURT.netPost - COURT.netCentre) * along;
}

export type Bump = 'bounce' | 'net' | null;

/** Move the ball one step. Says whether it bounced or caught the net. */
export function fly(ball: Ball): Bump {
  const fromY = ball.y;
  const fromZ = ball.z;
  ball.vy -= GRAVITY * STEP;
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  ball.z += ball.vz * STEP;

  const crossed = fromZ !== 0 && fromZ * ball.z <= 0;
  if (crossed && Math.abs(ball.x) < COURT.post) {
    const part = fromZ / (fromZ - ball.z);
    const height = fromY + (ball.y - fromY) * part;
    if (height < netHeight(ball.x)) {
      // Dead in the mesh: it drops on the side it came from.
      ball.z = Math.sign(fromZ) * 0.12;
      ball.y = Math.max(0, height);
      ball.vz *= -0.1;
      ball.vx *= 0.25;
      ball.vy = Math.min(0, ball.vy) * 0.3;
      return 'net';
    }
  }

  if (ball.y <= 0 && ball.vy < 0) {
    const impact = -ball.vy;
    ball.y = 0;
    ball.vx *= 0.76;
    ball.vz *= 0.76;
    // A soft landing is a roll, not another bounce.
    if (impact < 1.2) {
      ball.vy = 0;
      return null;
    }
    ball.vy = impact * 0.72;
    return 'bounce';
  }
  return null;
}

export interface Velocity {
  vx: number;
  vy: number;
  vz: number;
}

/** The throw that carries a ball from `from` to the ground at `to` in `time`. */
export function launch(
  from: { x: number; y: number; z: number },
  to: Spot,
  time: number,
): Velocity {
  return {
    vx: (to.x - from.x) / time,
    vy: (0.5 * GRAVITY * time * time - from.y) / time,
    vz: (to.z - from.z) / time,
  };
}

/** Height above the net tape where the path crosses it; Infinity if it never does. */
export function clearance(
  from: { x: number; y: number; z: number },
  velocity: Velocity,
): number {
  if (velocity.vz === 0 || from.z * velocity.vz >= 0) return Infinity;
  const time = -from.z / velocity.vz;
  const height = from.y + velocity.vy * time - 0.5 * GRAVITY * time * time;
  return height - netHeight(from.x + velocity.vx * time);
}

/**
 * A shot to `to`. `time` is how fast the player wants it; if that would put
 * the ball in the net, the shot is floated just enough to clear the tape.
 */
export function shot(
  from: { x: number; y: number; z: number },
  to: Spot,
  time: number,
  margin = 0.22,
): Velocity {
  let velocity = launch(from, to, time);
  for (let extra = 0.04; extra <= 2 && clearance(from, velocity) < margin;) {
    velocity = launch(from, to, time + extra);
    extra += 0.04;
  }
  return velocity;
}

/** Where the ball next comes down, and how long that takes, ignoring the net. */
export function landing(ball: Ball): Spot & { time: number } {
  const time =
    (ball.vy + Math.sqrt(ball.vy * ball.vy + 2 * GRAVITY * ball.y)) / GRAVITY;
  return { x: ball.x + ball.vx * time, z: ball.z + ball.vz * time, time };
}

/**
 * Where a player should stand to return this ball: on its path after the
 * bounce, where it has come back down to hitting height. If it never gets
 * that high, the top of the bounce. Pass `bounced` for a ball that has already
 * had its bounce.
 */
export function meet(
  ball: Ball,
  height = 1,
  bounced = false,
): Spot & { frames: number } {
  const ghost = { ...ball };
  let best = { x: ghost.x, z: ghost.z, frames: 0 };
  for (let frames = 1; frames <= 360; frames++) {
    const bump = fly(ghost);
    if (bump === 'net') return { x: ghost.x, z: ghost.z, frames };
    // A ball that lands too softly to bounce is rolling, which counts too.
    if (bump === 'bounce' || (ghost.y === 0 && ghost.vy === 0)) {
      if (bounced) return best;
      bounced = true;
    }
    if (!bounced) continue;
    best = { x: ghost.x, z: ghost.z, frames };
    if (ghost.vy < 0 && ghost.y <= height) return best;
  }
  return best;
}

/** Is a ball that landed here inside the singles court on the given side? */
export function inCourt(spot: Spot, side: 1 | -1): boolean {
  const along = spot.z * side;
  return (
    Math.abs(spot.x) <= COURT.width + 0.04 &&
    along >= 0 &&
    along <= COURT.length + 0.04
  );
}

/**
 * Is a serve that landed here in the right box? `side` is the end it was hit
 * toward, and `half` is which half of that end the box is in (-1 for x below
 * zero, 1 for above).
 */
export function inBox(spot: Spot, side: 1 | -1, half: 1 | -1): boolean {
  const along = spot.z * side;
  const across = spot.x * half;
  return (
    across >= -0.04 &&
    across <= COURT.width + 0.04 &&
    along >= 0 &&
    along <= COURT.service + 0.04
  );
}
