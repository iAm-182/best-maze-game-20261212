// Procedural maze generation: recursive backtracker, braiding, and placement of
// the exit, keys, doors, lever gates, lamp-oil flasks, stars, traps,
// checkpoints, portal pairs and lantern flares on the carved corridors.

import { makeRng, shuffleInPlace, pickRandom } from "./rng.js";
import { placeLeversAndGates } from "./levers.js";
import { placeOilFlasks } from "./lamp-oil.js";

export const TILE = { WALL: 0, FLOOR: 1, DOOR: 2, GATE: 3 };

export function generateMaze(level) {
  const rng = makeRng(level.seed);
  const cols = level.cols;
  const rows = level.rows;
  const grid = [];
  for (let y = 0; y < rows; y++) grid.push(new Array(cols).fill(TILE.WALL));

  carveWithBacktracker(grid, cols, rows, rng);
  braidMaze(grid, cols, rows, level.braid, rng);

  const start = { x: 1, y: 1 };
  const distances = floodDistances(grid, cols, rows, start, null);
  const exit = farthestCell(distances, cols, rows, start);
  const solution = shortestPath(grid, cols, rows, start, exit, null);

  const placed = placeFeatures(grid, cols, rows, level, rng, start, exit, solution);

  const deadEnds = collectDeadEnds(grid, cols, rows, start, exit);
  return {
    cols,
    rows,
    grid,
    start,
    exit,
    solution,
    keys: placed.keys,
    doors: placed.doors,
    levers: placed.levers,
    gates: placed.gates,
    oils: placed.oils,
    stars: placed.stars,
    traps: placed.traps,
    checkpoint: placed.checkpoint,
    wispSpawns: placed.wispSpawns,
    portals: placed.portals,
    flares: placed.flares,
    deadEnds,
    deadEndSet: new Set(deadEnds.map((c) => c.x + "," + c.y)),
    floorCount: countFloors(grid, cols, rows),
  };
}

function carveWithBacktracker(grid, cols, rows, rng) {
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = TILE.FLOOR;
  const dirs = [
    { x: 2, y: 0 }, { x: -2, y: 0 }, { x: 0, y: 2 }, { x: 0, y: -2 },
  ];
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const d of dirs) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === TILE.WALL) {
        options.push({ x: nx, y: ny, wx: cell.x + d.x / 2, wy: cell.y + d.y / 2 });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = pickRandom(rng, options);
    grid[next.wy][next.wx] = TILE.FLOOR;
    grid[next.y][next.x] = TILE.FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
}

function braidMaze(grid, cols, rows, braidChance, rng) {
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== TILE.FLOOR) continue;
      if (countOpenNeighbours(grid, x, y) !== 1) continue;
      if (rng() >= braidChance) continue;
      const walls = [];
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === TILE.WALL) {
          if (grid[ny + d.y] && grid[ny + d.y][nx + d.x] === TILE.FLOOR) walls.push({ x: nx, y: ny });
        }
      }
      if (walls.length > 0) {
        const w = pickRandom(rng, walls);
        grid[w.y][w.x] = TILE.FLOOR;
      }
    }
  }
}

export function countOpenNeighbours(grid, x, y) {
  let n = 0;
  for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
    const nx = x + d.x;
    const ny = y + d.y;
    if (grid[ny] && grid[ny][nx] !== TILE.WALL) n++;
  }
  return n;
}

export function isWalkable(grid, x, y, openDoors) {
  if (!grid[y] || grid[y][x] === undefined) return false;
  const t = grid[y][x];
  if (t === TILE.FLOOR) return true;
  // Locked doors and shut lever gates share the open-set: a cell is walkable
  // only when its door was unlocked or its gate was raised by its lever.
  if (t === TILE.DOOR || t === TILE.GATE) return openDoors ? openDoors.has(x + "," + y) : false;
  return false;
}

export function floodDistances(grid, cols, rows, from, openDoors) {
  const dist = [];
  for (let y = 0; y < rows; y++) dist.push(new Array(cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  let head = 0;
  while (head < queue.length) {
    const c = queue[head++];
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = c.x + d.x;
      const ny = c.y + d.y;
      if (dist[ny] && dist[ny][nx] === -1 && isWalkable(grid, nx, ny, openDoors)) {
        dist[ny][nx] = dist[c.y][c.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

export function shortestPath(grid, cols, rows, from, to, openDoors) {
  const prev = new Map();
  const seen = new Set([from.x + "," + from.y]);
  const queue = [from];
  let head = 0;
  while (head < queue.length) {
    const c = queue[head++];
    if (c.x === to.x && c.y === to.y) break;
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = c.x + d.x;
      const ny = c.y + d.y;
      const key = nx + "," + ny;
      if (!seen.has(key) && isWalkable(grid, nx, ny, openDoors)) {
        seen.add(key);
        prev.set(key, c);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  if (!seen.has(to.x + "," + to.y)) return [];
  const path = [];
  let cur = to;
  while (cur) {
    path.push(cur);
    if (cur.x === from.x && cur.y === from.y) break;
    cur = prev.get(cur.x + "," + cur.y);
  }
  return path.reverse();
}

function farthestCell(distances, cols, rows, start) {
  let best = start;
  let bestD = -1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (distances[y][x] > bestD) {
        bestD = distances[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}

function collectDeadEnds(grid, cols, rows, start, exit) {
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== TILE.FLOOR) continue;
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      if (countOpenNeighbours(grid, x, y) === 1) deadEnds.push({ x, y });
    }
  }
  return deadEnds;
}

function countFloors(grid, cols, rows) {
  let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y][x] !== TILE.WALL) n++;
  return n;
}

function reachableFeatureCell(grid, cols, rows, start, doors, doorIndex, deadEnds, branches, used) {
  const openEarlier = new Set();
  for (const d of doors) if (d.id < doorIndex) openEarlier.add(d.x + "," + d.y);
  const dist = floodDistances(grid, cols, rows, start, openEarlier);
  for (const pool of [deadEnds, branches]) {
    for (const c of pool) {
      const k = c.x + "," + c.y;
      if (!used.has(k) && dist[c.y][c.x] >= 0) {
        used.add(k);
        return c;
      }
    }
  }
  return null;
}

function placeFeatures(grid, cols, rows, level, rng, start, exit, solution) {
  const onSolution = new Set(solution.map((c) => c.x + "," + c.y));
  const deadEnds = [];
  const branches = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== TILE.FLOOR) continue;
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const open = countOpenNeighbours(grid, x, y);
      if (open === 1) deadEnds.push({ x, y });
      else if (open >= 3) branches.push({ x, y });
    }
  }
  shuffleInPlace(rng, deadEnds);
  shuffleInPlace(rng, branches);
  const used = new Set([start.x + "," + start.y, exit.x + "," + exit.y]);
  const take = (pool) => {
    for (const c of pool) {
      const k = c.x + "," + c.y;
      if (!used.has(k)) {
        used.add(k);
        return c;
      }
    }
    return null;
  };

  const doors = [];
  const keys = [];
  if (level.keys > 0 && solution.length > 12) {
    for (let i = 0; i < level.keys; i++) {
      const at = Math.floor(solution.length * (0.55 + i * 0.15));
      const doorCell = solution[Math.min(at, solution.length - 2)];
      if (doorCell && !used.has(doorCell.x + "," + doorCell.y)) {
        grid[doorCell.y][doorCell.x] = TILE.DOOR;
        doors.push({ x: doorCell.x, y: doorCell.y, id: i, open: false });
        used.add(doorCell.x + "," + doorCell.y);
        const keyCell = reachableFeatureCell(grid, cols, rows, start, doors, i, deadEnds, branches, used);
        if (keyCell) keys.push({ x: keyCell.x, y: keyCell.y, id: i, taken: false });
      }
    }
  }

  // Lever gates go in before the optional pickups so their levers claim the
  // reachable side corridors first and the escape route stays solvable.
  const leverGates = placeLeversAndGates(grid, cols, rows, level, start, solution, doors, deadEnds, branches, used, floodDistances, TILE);
  const oils = placeOilFlasks(level, used, branches, deadEnds);

  const stars = [];
  for (let i = 0; i < level.stars; i++) {
    const c = take(deadEnds) || take(branches);
    if (c) stars.push({ x: c.x, y: c.y, taken: false });
  }

  const traps = [];
  const trapPool = branches.filter((c) => !onSolution.has(c.x + "," + c.y));
  shuffleInPlace(rng, trapPool);
  for (let i = 0; i < level.traps; i++) {
    const c = take(trapPool) || take(branches);
    if (c) traps.push({ x: c.x, y: c.y, sprung: false });
  }

  let checkpoint = { x: start.x, y: start.y };
  if (solution.length > 8) checkpoint = { ...solution[Math.floor(solution.length * 0.4)] };

  const wispSpawns = [];
  for (let i = 0; i < level.wisps; i++) {
    const c = take(branches);
    if (c) wispSpawns.push(c);
  }

  const portals = placePortalPairs(grid, cols, rows, level, rng, start, solution, used, branches, deadEnds, checkpoint, doors, leverGates.gates);
  const flares = placeLanternFlares(level, used, branches, deadEnds);

  return { keys, doors, levers: leverGates.levers, gates: leverGates.gates, oils, stars, traps, checkpoint, wispSpawns, portals, flares };
}

function placePortalPairs(grid, cols, rows, level, rng, start, solution, used, branches, deadEnds, checkpoint, doors, gates) {
  const portals = [];
  const pairCount = level.portals || 0;
  if (pairCount <= 0) return portals;
  // Distances treat every blocker as openable, while the depth map counts
  // doors and lever gates alike as partitions a portal pair must not straddle.
  const doorsOpen = new Set(doors.map((d) => d.x + "," + d.y));
  for (const g of gates) doorsOpen.add(g.x + "," + g.y);
  const distFromStart = floodDistances(grid, cols, rows, start, doorsOpen);
  const doorDepth = doorDepthByCell(grid, cols, rows, start, doors, gates);
  const minGap = Math.max(10, Math.floor(solution.length * 0.3));
  const pool = [];
  for (const c of branches.concat(deadEnds)) {
    const k = c.x + "," + c.y;
    if (used.has(k)) continue;
    if (c.x === checkpoint.x && c.y === checkpoint.y) continue;
    pool.push(c);
  }
  // Side pockets run dry in small vaults once levers, oil and stars claim
  // them; top the pool up with plain corridor cells so portal pairs still
  // land in every vault that asks for them.
  if (pool.length < 10) {
    const inPool = new Set(pool.map((c) => c.x + "," + c.y));
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const k = x + "," + y;
        if (grid[y][x] !== TILE.FLOOR || used.has(k) || inPool.has(k)) continue;
        if (x === checkpoint.x && y === checkpoint.y) continue;
        if (distFromStart[y][x] < 6) continue;
        pool.push({ x, y });
      }
    }
  }
  shuffleInPlace(rng, pool);
  for (let pair = 0; pair < pairCount; pair++) {
    let best = null;
    for (const a of pool) {
      const ka = a.x + "," + a.y;
      if (used.has(ka)) continue;
      const distFromA = floodDistances(grid, cols, rows, a, doorsOpen);
      for (const b of pool) {
        const kb = b.x + "," + b.y;
        if (used.has(kb) || kb === ka) continue;
        const gap = distFromA[b.y][b.x];
        if (gap < 8) continue;
        // A pair may straddle one partition: the far pad becomes a reward
        // route once its door or gate opens, never a solvability crutch.
        if (Math.abs(doorDepth[a.y][a.x] - doorDepth[b.y][b.x]) > 1) continue;
        if (Math.abs(distFromStart[a.y][a.x] - distFromStart[b.y][b.x]) < 4) continue;
        if (!best || gap > best.gap) best = { a, b, gap };
        if (gap >= minGap) break;
      }
      if (best && best.gap >= minGap) break;
    }
    if (!best) break;
    portals.push({ x: best.a.x, y: best.a.y, pair, label: "ABCDEF"[pair % 6] });
    portals.push({ x: best.b.x, y: best.b.y, pair, label: "ABCDEF"[pair % 6] });
    used.add(best.a.x + "," + best.a.y);
    used.add(best.b.x + "," + best.b.y);
  }
  return portals;
}

function doorDepthByCell(grid, cols, rows, start, doors, gates) {
  const doorCells = new Set(doors.map((d) => d.x + "," + d.y));
  for (const g of gates || []) doorCells.add(g.x + "," + g.y);
  const depth = [];
  for (let y = 0; y < rows; y++) depth.push(new Array(cols).fill(-1));
  const queue = [start];
  depth[start.y][start.x] = 0;
  let head = 0;
  while (head < queue.length) {
    const c = queue[head++];
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = c.x + d.x;
      const ny = c.y + d.y;
      if (!grid[ny] || grid[ny][nx] === TILE.WALL) continue;
      const nd = depth[c.y][c.x] + (doorCells.has(nx + "," + ny) ? 1 : 0);
      if (depth[ny][nx] === -1 || nd < depth[ny][nx]) {
        depth[ny][nx] = nd;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return depth;
}

function placeLanternFlares(level, used, branches, deadEnds) {
  const flares = [];
  const count = level.flares || 0;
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
    if (c) flares.push({ x: c.x, y: c.y, taken: false });
  }
  return flares;
}
