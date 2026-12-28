/* Tennis scoring: points inside a game, games inside a match. */

export type Side = 'you' | 'cpu';

export const other = (side: Side): Side => (side === 'you' ? 'cpu' : 'you');

export interface Score {
  points: Record<Side, number>;
  games: Record<Side, number>;
  server: Side;
}

export function freshScore(server: Side = 'you'): Score {
  return { points: { you: 0, cpu: 0 }, games: { you: 0, cpu: 0 }, server };
}

export type Outcome = 'point' | 'game' | 'match';

/**
 * Give `side` the point. A game needs four points and a lead of two; winning
 * one hands the serve over. The match goes to the first to `gamesToWin`.
 */
export function award(score: Score, side: Side, gamesToWin: number): Outcome {
  const { points, games } = score;
  points[side]++;
  if (points[side] < 4 || points[side] - points[other(side)] < 2)
    return 'point';
  games[side]++;
  points.you = 0;
  points.cpu = 0;
  score.server = other(score.server);
  return games[side] >= gamesToWin ? 'match' : 'game';
}

const NAMES = ['0', '15', '30', '40'];

/** What the scoreboard shows for each player's points in this game. */
export function calls(score: Score): Record<Side, string> {
  const { you, cpu } = score.points;
  if (you >= 3 && cpu >= 3) {
    if (you === cpu) return { you: '40', cpu: '40' };
    return you > cpu ? { you: 'Ad', cpu: '' } : { you: '', cpu: 'Ad' };
  }
  return { you: NAMES[Math.min(you, 3)]!, cpu: NAMES[Math.min(cpu, 3)]! };
}

const SPOKEN = ['Love', '15', '30', '40'];

/** The umpire's call before a point, server's score first. */
export function spoken(score: Score, names: Record<Side, string>): string {
  const mine = score.points[score.server];
  const theirs = score.points[other(score.server)];
  if (mine >= 3 && theirs >= 3) {
    if (mine === theirs) return 'Deuce';
    return `Advantage ${names[mine > theirs ? score.server : other(score.server)]}`;
  }
  if (mine === theirs) return `${SPOKEN[mine]} all`;
  return `${SPOKEN[Math.min(mine, 3)]}-${SPOKEN[Math.min(theirs, 3)]}`;
}

/**
 * Which side of the centre mark the server stands on: 1 for their right (the
 * deuce court, where every game starts), -1 for their left.
 */
export function serviceCourt(score: Score): 1 | -1 {
  return (score.points.you + score.points.cpu) % 2 === 0 ? 1 : -1;
}
