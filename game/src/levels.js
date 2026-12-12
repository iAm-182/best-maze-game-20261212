// Level definitions: each level grows the maze and adds a reason to be harder.

export const LEVELS = [
  { name: "First Light", cols: 15, rows: 11, braid: 0.10, stars: 3, traps: 0, wisps: 0, keys: 0, portals: 0, flares: 1, seed: 1201 },
  { name: "Twisted Roots", cols: 19, rows: 13, braid: 0.08, stars: 4, traps: 2, wisps: 0, keys: 1, portals: 1, flares: 1, seed: 2407 },
  { name: "The Wisp Wakes", cols: 23, rows: 15, braid: 0.06, stars: 5, traps: 3, wisps: 1, keys: 1, portals: 1, flares: 2, seed: 3911 },
  { name: "Ember Vaults", cols: 27, rows: 17, braid: 0.05, stars: 6, traps: 5, wisps: 1, keys: 2, portals: 2, flares: 2, seed: 4813 },
  { name: "Gloomspire", cols: 31, rows: 19, braid: 0.04, stars: 7, traps: 6, wisps: 2, keys: 2, portals: 2, flares: 2, seed: 5729 },
  { name: "The Long Dark", cols: 35, rows: 21, braid: 0.03, stars: 8, traps: 8, wisps: 2, keys: 2, portals: 2, flares: 3, seed: 6641 },
  { name: "Heart of Lumen", cols: 41, rows: 25, braid: 0.02, stars: 10, traps: 10, wisps: 3, keys: 3, portals: 3, flares: 3, seed: 7547 },
];

export function levelFor(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const base = LEVELS[LEVELS.length - 1];
  return {
    name: "Beyond the Heart " + extra,
    cols: base.cols + extra * 2,
    rows: base.rows + extra * 2,
    braid: 0.02,
    stars: base.stars + extra,
    traps: base.traps + extra,
    wisps: Math.min(4, base.wisps + Math.floor(extra / 2)),
    keys: 3,
    portals: Math.min(4, base.portals + Math.floor(extra / 2)),
    flares: base.flares + extra,
    seed: base.seed + extra * 977,
  };
}

export function parTimeSeconds(level, solutionLength) {
  return Math.round(solutionLength * 0.55 + level.cols);
}

export function ratingFor(timeSec, moves, starsGot, starsTotal, parSec) {
  let points = 0;
  if (timeSec <= parSec) points += 2;
  else if (timeSec <= parSec * 1.6) points += 1;
  if (starsTotal > 0 && starsGot === starsTotal) points += 2;
  else if (starsTotal > 0 && starsGot >= Math.ceil(starsTotal / 2)) points += 1;
  if (moves <= parSec * 2) points += 1;
  if (points >= 5) return "S";
  if (points >= 4) return "A";
  if (points >= 2) return "B";
  return "C";
}
