// Level definitions: a twelve-level campaign in three acts. Each act grows the
// maze and adds a reason to be harder — keys and doors, then levers and lamp
// oil, then denser hunts — so depth is visible in the campaign strip itself.

export const CAMPAIGN_LEVELS = 12;

export const ACTS = [
  { name: "Act I · Kindling Vaults", short: "ACT I", firstLevel: 0, lastLevel: 3 },
  { name: "Act II · Tidebound Vaults", short: "ACT II", firstLevel: 4, lastLevel: 7 },
  { name: "Act III · Heart Vaults", short: "ACT III", firstLevel: 8, lastLevel: 11 },
];

export const LEVELS = [
  { name: "First Light", cols: 15, rows: 11, braid: 0.10, stars: 3, traps: 0, wisps: 0, keys: 0, portals: 0, flares: 1, levers: 0, oils: 2, seed: 1201 },
  { name: "Twisted Roots", cols: 19, rows: 13, braid: 0.08, stars: 4, traps: 2, wisps: 0, keys: 1, portals: 1, flares: 1, levers: 1, oils: 2, seed: 2407 },
  { name: "The Wisp Wakes", cols: 23, rows: 15, braid: 0.06, stars: 5, traps: 3, wisps: 1, keys: 1, portals: 1, flares: 2, levers: 1, oils: 3, seed: 3911 },
  { name: "Ember Vaults", cols: 27, rows: 17, braid: 0.05, stars: 6, traps: 5, wisps: 1, keys: 2, portals: 2, flares: 2, levers: 2, oils: 3, seed: 4813 },
  { name: "Tidegate Steps", cols: 29, rows: 19, braid: 0.05, stars: 6, traps: 5, wisps: 1, keys: 2, portals: 2, flares: 2, levers: 2, oils: 4, seed: 5303 },
  { name: "Gloomspire", cols: 31, rows: 19, braid: 0.04, stars: 7, traps: 6, wisps: 2, keys: 2, portals: 2, flares: 2, levers: 2, oils: 4, seed: 5729 },
  { name: "The Long Dark", cols: 35, rows: 21, braid: 0.03, stars: 8, traps: 8, wisps: 2, keys: 2, portals: 2, flares: 3, levers: 3, oils: 5, seed: 6641 },
  { name: "Sunken Bellworks", cols: 37, rows: 23, braid: 0.03, stars: 8, traps: 9, wisps: 2, keys: 3, portals: 3, flares: 3, levers: 3, oils: 5, seed: 7013 },
  { name: "Vault of Embers", cols: 39, rows: 23, braid: 0.025, stars: 9, traps: 10, wisps: 3, keys: 3, portals: 3, flares: 3, levers: 3, oils: 6, seed: 7309 },
  { name: "The Drowned Stair", cols: 41, rows: 25, braid: 0.02, stars: 10, traps: 10, wisps: 3, keys: 3, portals: 3, flares: 3, levers: 3, oils: 6, seed: 7547 },
  { name: "Throne of Mist", cols: 43, rows: 25, braid: 0.02, stars: 10, traps: 12, wisps: 3, keys: 3, portals: 4, flares: 4, levers: 4, oils: 7, seed: 7937 },
  { name: "Heart of Lumen", cols: 45, rows: 27, braid: 0.015, stars: 12, traps: 12, wisps: 4, keys: 3, portals: 4, flares: 4, levers: 4, oils: 7, seed: 8311 },
];

export function actForLevel(index) {
  for (const act of ACTS) {
    if (index >= act.firstLevel && index <= act.lastLevel) return act;
  }
  return ACTS[ACTS.length - 1];
}

export function levelFor(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const base = LEVELS[LEVELS.length - 1];
  return {
    name: "Beyond the Heart " + extra,
    cols: base.cols + extra * 2,
    rows: base.rows + extra * 2,
    braid: 0.015,
    stars: base.stars + extra,
    traps: base.traps + extra,
    wisps: Math.min(5, base.wisps + Math.floor(extra / 2)),
    keys: 3,
    portals: Math.min(5, base.portals + Math.floor(extra / 2)),
    flares: base.flares + extra,
    levers: Math.min(5, base.levers + Math.floor(extra / 2)),
    oils: base.oils + extra,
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
