// Levers and gates: a numbered lever reroutes the maze by raising its barred
// gate. The gate sits on the escape route, the lever waits in a side corridor
// the player can always reach first, and both wear the same number so the
// cause and its effect read at a glance.

export const LEVER_SCORE = 40;

export function leverAt(levers, x, y) {
  for (const lever of levers) {
    if (lever.x === x && lever.y === y) return lever;
  }
  return null;
}

export function gateForLever(gates, lever) {
  for (const gate of gates) {
    if (gate.id === lever.id) return gate;
  }
  return null;
}

export function gateAt(gates, x, y) {
  for (const gate of gates) {
    if (gate.x === x && gate.y === y) return gate;
  }
  return null;
}

// Pulling a lever raises its gate for good. Returns the gate it opened, or
// null when the lever was already pulled.
export function toggleGateLever(lever, gates) {
  if (lever.pulled) return null;
  lever.pulled = true;
  const gate = gateForLever(gates, lever);
  if (gate) gate.open = true;
  return gate;
}

export function countOpenGates(gates) {
  let n = 0;
  for (const gate of gates) if (gate.open) n++;
  return n;
}

// Place gate/lever pairs on the escape route. Gate i blocks the solution at a
// rising fraction; its lever is drawn from side cells reachable with every
// key-door openable but gates i..end still shut, so the lever is always
// reachable before its gate and the level stays solvable by construction.
export function placeLeversAndGates(grid, cols, rows, level, start, solution, doors, deadEnds, branches, used, floodDistances, TILE) {
  const gates = [];
  const levers = [];
  const count = level.levers || 0;
  if (count <= 0 || solution.length < 16) return { gates, levers };
  const fractions = [0.32, 0.58, 0.76, 0.88, 0.44];
  for (let i = 0; i < count; i++) {
    const at = Math.floor(solution.length * fractions[i % fractions.length]);
    const gateCell = solution[Math.min(Math.max(at, 3), solution.length - 2)];
    if (!gateCell || used.has(gateCell.x + "," + gateCell.y)) continue;
    grid[gateCell.y][gateCell.x] = TILE.GATE;
    const gate = { x: gateCell.x, y: gateCell.y, id: gates.length, open: false };
    gates.push(gate);
    used.add(gateCell.x + "," + gateCell.y);
    const leverCell = reachableLeverCell(grid, cols, rows, start, doors, gates, deadEnds, branches, used, floodDistances, solution);
    if (leverCell) {
      levers.push({ x: leverCell.x, y: leverCell.y, id: gate.id, pulled: false });
    } else {
      // No reachable side cell: lift the gate again rather than wall the exit.
      grid[gateCell.y][gateCell.x] = TILE.FLOOR;
      gates.pop();
    }
  }
  return { gates, levers };
}

function reachableLeverCell(grid, cols, rows, start, doors, gates, deadEnds, branches, used, floodDistances, solution) {
  const passable = new Set();
  for (const d of doors) passable.add(d.x + "," + d.y);
  for (const g of gates) if (g.open) passable.add(g.x + "," + g.y);
  const dist = floodDistances(grid, cols, rows, start, passable);
  for (const pool of [deadEnds, branches]) {
    for (const c of pool) {
      const k = c.x + "," + c.y;
      if (!used.has(k) && dist[c.y][c.x] >= 2) {
        used.add(k);
        return c;
      }
    }
  }
  // Fallback: any reachable corridor cell off the escape route, farthest
  // first, so a lever is placed even when side pockets are already claimed.
  const onSolution = new Set(solution.map((c) => c.x + "," + c.y));
  let best = null;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const k = x + "," + y;
      if (used.has(k) || onSolution.has(k)) continue;
      if (dist[y][x] >= 3 && (!best || dist[y][x] > best.d)) best = { x, y, d: dist[y][x] };
    }
  }
  if (best) {
    used.add(best.x + "," + best.y);
    return { x: best.x, y: best.y };
  }
  return null;
}
