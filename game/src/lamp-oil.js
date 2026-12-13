// Lamp oil: the lantern burns one measure of oil per step, so a long detour
// literally dims the maze. Amber oil flasks refill the lamp; the light radius
// steps down as the gauge falls but never below a playable floor, and a flare
// still punches the fog back on top of whatever oil remains.

export const OIL_MAX = 100;
export const OIL_PER_MOVE = 1;
export const OIL_REFILL = 45;
export const OIL_SCORE = 20;
export const OIL_LOW = 25;
export const OIL_MIN_RADIUS = 4;

export function drainLampOil(oil) {
  return Math.max(0, oil - OIL_PER_MOVE);
}

export function refillLampOil(oil) {
  return Math.min(OIL_MAX, oil + OIL_REFILL);
}

// Light radius by oil level: full lamp sees seven cells, a dying lamp four.
export function lightRadiusForOil(oil) {
  if (oil > 60) return 7;
  if (oil > 35) return 6;
  if (oil > 15) return 5;
  return OIL_MIN_RADIUS;
}

export function oilFlaskAt(oils, x, y) {
  for (const flask of oils) {
    if (!flask.taken && flask.x === x && flask.y === y) return flask;
  }
  return null;
}

// Oil flasks wait in side corridors, so refilling the lamp is a route choice
// with a visible payoff rather than a chore on the escape path.
export function placeOilFlasks(level, used, branches, deadEnds) {
  const oils = [];
  const count = level.oils || 0;
  const takeFree = (pool) => {
    for (const c of pool) {
      const k = c.x + "," + c.y;
      if (!used.has(k)) {
        used.add(k);
        return c;
      }
    }
    return null;
  };
  for (let i = 0; i < count; i++) {
    const c = takeFree(branches) || takeFree(deadEnds);
    if (c) oils.push({ x: c.x, y: c.y, taken: false });
  }
  return oils;
}
