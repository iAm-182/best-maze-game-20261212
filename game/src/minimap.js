// The minimap: a filling chart that inks in corridor by corridor as the player
// explores, with icons for the player, exit, keys, doors, lever gates, oil
// flasks, portals and danger once discovered, and a legend naming them all.

import { TILE } from "./maze-generator.js";
import { PALETTE, drawStarShape } from "./renderer.js";

export function drawMinimap(ctx, rect, state) {
  const { maze, explored, player, heldKeys } = state;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP", rect.x + 14, rect.y + 28);
  const pct = exploredPercent(state);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(pct + "% explored", rect.x + rect.w - 14, rect.y + 28);

  const pad = 14;
  const mapW = rect.w - pad * 2;
  const mapH = rect.h - 96;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = rect.x + (rect.w - cell * maze.cols) / 2;
  const oy = rect.y + 44 + (mapH - cell * maze.rows) / 2;

  ctx.fillStyle = "#1d1440";
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = x + "," + y;
      const tile = maze.grid[y][x];
      if (tile === TILE.WALL) {
        if (wallKnown(maze, explored, x, y)) {
          ctx.fillStyle = "#6b55b8";
          ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
        }
        continue;
      }
      if (!explored.has(key)) {
        // Fog dot: unexplored ground shows as mist, so the map visibly fills.
        ctx.fillStyle = "#3d2c6e";
        ctx.beginPath();
        ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(1.2, cell * 0.16), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = tile === TILE.DOOR ? "#c47a1e" : tile === TILE.GATE ? "#00b8c4" : "#f2d98c";
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  if (state.trail) {
    ctx.fillStyle = "rgba(122,70,0,0.85)";
    for (const c of state.trail.cells) {
      if (!explored.has(c.x + "," + c.y)) continue;
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(1.6, cell * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const trap of maze.traps) {
    if (trap.sprung || !explored.has(trap.x + "," + trap.y)) continue;
    ctx.fillStyle = PALETTE.trap;
    ctx.beginPath();
    ctx.arc(ox + (trap.x + 0.5) * cell, oy + (trap.y + 0.5) * cell, Math.max(2.5, cell * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const pad of maze.portals) {
    if (!explored.has(pad.x + "," + pad.y)) continue;
    const px2 = ox + (pad.x + 0.5) * cell;
    const py2 = oy + (pad.y + 0.5) * cell;
    ctx.fillStyle = PALETTE.portal;
    ctx.beginPath();
    ctx.arc(px2, py2, Math.max(4, cell * 0.55), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(8, cell * 0.75) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(pad.label, px2, py2 + cell * 0.28);
  }
  for (const f of maze.flares) {
    if (f.taken || !explored.has(f.x + "," + f.y)) continue;
    ctx.fillStyle = PALETTE.flare;
    ctx.beginPath();
    ctx.arc(ox + (f.x + 0.5) * cell, oy + (f.y + 0.5) * cell, Math.max(3, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const flask of maze.oils) {
    if (flask.taken || !explored.has(flask.x + "," + flask.y)) continue;
    ctx.fillStyle = PALETTE.oil;
    ctx.beginPath();
    ctx.arc(ox + (flask.x + 0.5) * cell, oy + (flask.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(ox + (flask.x + 0.5) * cell, oy + (flask.y + 0.5) * cell, Math.max(1.4, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const lever of maze.levers) {
    if (!explored.has(lever.x + "," + lever.y)) continue;
    const lx = ox + (lever.x + 0.5) * cell;
    const ly = oy + (lever.y + 0.5) * cell;
    ctx.fillStyle = lever.pulled ? "#2eff9e" : PALETTE.lever;
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(4.5, cell * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#04242a";
    ctx.font = "bold " + Math.max(8, cell * 0.72) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("L" + (lever.id + 1), lx, ly + cell * 0.27);
  }
  for (const gate of maze.gates) {
    if (!explored.has(gate.x + "," + gate.y)) continue;
    const gx = ox + (gate.x + 0.5) * cell;
    const gy = oy + (gate.y + 0.5) * cell;
    ctx.strokeStyle = gate.open ? "#2eff9e" : PALETTE.lever;
    ctx.lineWidth = Math.max(1.5, cell * 0.16);
    ctx.strokeRect(gx - cell * 0.42, gy - cell * 0.42, cell * 0.84, cell * 0.84);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(8, cell * 0.72) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(gate.id + 1), gx, gy + cell * 0.27);
  }
  for (const door of maze.doors) {
    if (!explored.has(door.x + "," + door.y)) continue;
    ctx.fillStyle = door.open ? "#ffe9c4" : "#ffd94d";
    ctx.font = "bold " + Math.max(8, cell * 0.75) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("D", ox + (door.x + 0.5) * cell, oy + (door.y + 0.5) * cell + cell * 0.28);
  }

  const exitKnown = explored.has(maze.exit.x + "," + maze.exit.y);
  if (exitKnown) {
    const ex = ox + (maze.exit.x + 0.5) * cell;
    const ey = oy + (maze.exit.y + 0.5) * cell;
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4, cell * 0.55), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#04240f";
    ctx.font = "bold " + Math.max(9, cell * 0.8) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("E", ex, ey + cell * 0.3);
  } else {
    drawExitHintArrow(ctx, rect, state, ox, oy, cell);
  }

  for (const k of maze.keys) {
    if (k.taken || !explored.has(k.x + "," + k.y)) continue;
    ctx.fillStyle = PALETTE.key;
    ctx.beginPath();
    ctx.arc(ox + (k.x + 0.5) * cell, oy + (k.y + 0.5) * cell, Math.max(3, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of maze.stars) {
    if (s.taken || !explored.has(s.x + "," + s.y)) continue;
    drawStarShape(ctx, ox + (s.x + 0.5) * cell, oy + (s.y + 0.5) * cell, Math.max(3.5, cell * 0.5), PALETTE.star);
  }
  for (const w of state.wisps) {
    const wx = Math.round(w.drawX);
    const wy = Math.round(w.drawY);
    if (!explored.has(wx + "," + wy)) continue;
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(ox + (w.drawX + 0.5) * cell, oy + (w.drawY + 0.5) * cell, Math.max(3.5, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  const px = ox + (player.drawX + 0.5) * cell;
  const py = oy + (player.drawY + 0.5) * cell;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(px, py, Math.max(5.5, cell * 0.72), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.5, cell * 0.5), 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.font = "12.5px system-ui, sans-serif";
  const legendItem = (x, y, color, label) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(rect.x + x, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, rect.x + x + 9, y);
  };
  const row1 = rect.y + rect.h - 40;
  const row2 = rect.y + rect.h - 18;
  legendItem(14, row1, PALETTE.player, "You");
  legendItem(58, row1, "#2eff9e", "Exit");
  legendItem(102, row1, "#ffd94d", heldKeys.length > 0 ? "Key held!" : "Key");
  legendItem(196, row1, PALETTE.wisp, "Wisp");
  legendItem(244, row1, PALETTE.trap, "Spikes");
  legendItem(14, row2, PALETTE.lever, "Lever/Gate");
  legendItem(116, row2, PALETTE.oil, "Oil");
  legendItem(156, row2, PALETTE.portal, "Portal");
  legendItem(216, row2, PALETTE.star, "Star");
}

function wallKnown(maze, explored, x, y) {
  for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
    if (explored.has(x + d.x + "," + (y + d.y))) return true;
  }
  return false;
}

function drawExitHintArrow(ctx, rect, state, ox, oy, cell) {
  const { maze, player } = state;
  const px = ox + (player.drawX + 0.5) * cell;
  const py = oy + (player.drawY + 0.5) * cell;
  const angle = Math.atan2(maze.exit.y - player.drawY, maze.exit.x - player.drawX);
  const ax = px + Math.cos(angle) * cell * 2.2;
  const ay = py + Math.sin(angle) * cell * 2.2;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(46,255,158,0.85)";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.exit;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("exit", ax, ay - 12);
}

export function exploredPercent(state) {
  let seen = 0;
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      if (state.maze.grid[y][x] !== TILE.WALL && state.explored.has(x + "," + y)) seen++;
    }
  }
  return Math.round((seen / state.maze.floorCount) * 100);
}
