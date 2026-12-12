// The minimap: a live map that fills in corridor by corridor as the player explores,
// with the player, the exit, keys and danger marked once discovered.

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

  ctx.fillStyle = "#070b16";
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = x + "," + y;
      const tile = maze.grid[y][x];
      if (tile === TILE.WALL) {
        if (wallKnown(maze, explored, x, y)) {
          ctx.fillStyle = "#33436e";
          ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
        }
        continue;
      }
      if (!explored.has(key)) continue;
      ctx.fillStyle = tile === TILE.DOOR ? "#8a5f2e" : "#7fa6c9";
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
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
  ctx.arc(px, py, Math.max(4.5, cell * 0.62), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.muted;
  const legendY = rect.y + rect.h - 34;
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(rect.x + 22, legendY - 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText("You", rect.x + 34, legendY);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(rect.x + 96, legendY - 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText("Exit", rect.x + 108, legendY);
  ctx.fillStyle = PALETTE.key;
  ctx.beginPath();
  ctx.arc(rect.x + 160, legendY - 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(heldKeys.length > 0 ? "Key held!" : "Key", rect.x + 172, legendY);
  ctx.fillStyle = PALETTE.wisp;
  ctx.beginPath();
  ctx.arc(rect.x + 252, legendY - 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText("Wisp", rect.x + 264, legendY);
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
