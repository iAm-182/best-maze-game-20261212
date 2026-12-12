// Canvas rendering of the maze world: walls, floors, fog of war, the exit beacon,
// doors, keys, stars, traps, wisps and the lantern-carrying player.

import { TILE } from "./maze-generator.js";

export const PALETTE = {
  bg: "#0b1020",
  panel: "#141b31",
  panelEdge: "#2b3a63",
  wall: "#3d4a7a",
  wallTop: "#5a6cae",
  wallShadow: "#232c4d",
  floorA: "#1c2b3a",
  floorB: "#213344",
  floorSeen: "#2a4156",
  fog: "#05070f",
  exit: "#2eff9e",
  exitDark: "#0a5c38",
  player: "#ffb84d",
  playerDark: "#c97b1e",
  wisp: "#ff5ad2",
  key: "#ffd94d",
  door: "#b07a3f",
  star: "#ffe066",
  trap: "#ff5a5a",
  text: "#eef3ff",
  muted: "#9fb2d8",
};

export class MazeRenderer {
  constructor() {
    this.cameraX = 0;
    this.cameraY = 0;
    this.tile = 40;
    this.shake = 0;
    this.time = 0;
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  layoutFor(maze, view) {
    const fitTile = Math.floor(Math.min(view.w / maze.cols, view.h / maze.rows));
    this.tile = Math.max(22, Math.min(60, fitTile));
    this.view = view;
    return this.tile;
  }

  worldToScreen(wx, wy) {
    const t = this.tile;
    return {
      x: this.view.x + (wx - this.cameraX) * t + t / 2,
      y: this.view.y + (wy - this.cameraY) * t + t / 2,
    };
  }

  screenToCell(sx, sy) {
    const t = this.tile;
    return {
      x: Math.floor((sx - this.view.x) / t + this.cameraX),
      y: Math.floor((sy - this.view.y) / t + this.cameraY),
    };
  }

  updateCamera(player, maze, dt) {
    const t = this.tile;
    const viewCols = this.view.w / t;
    const viewRows = this.view.h / t;
    let targetX = player.drawX - viewCols / 2 + 0.5;
    let targetY = player.drawY - viewRows / 2 + 0.5;
    targetX = clamp(targetX, 0, Math.max(0, maze.cols - viewCols));
    targetY = clamp(targetY, 0, Math.max(0, maze.rows - viewRows));
    if (maze.cols <= viewCols) targetX = (maze.cols - viewCols) / 2;
    if (maze.rows <= viewRows) targetY = (maze.rows - viewRows) / 2;
    const k = Math.min(1, dt * 7);
    this.cameraX += (targetX - this.cameraX) * k;
    this.cameraY += (targetY - this.cameraY) * k;
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  snapCamera(player, maze) {
    const t = this.tile;
    const viewCols = this.view.w / t;
    const viewRows = this.view.h / t;
    this.cameraX = clamp(player.drawX - viewCols / 2 + 0.5, 0, Math.max(0, maze.cols - viewCols));
    this.cameraY = clamp(player.drawY - viewRows / 2 + 0.5, 0, Math.max(0, maze.rows - viewRows));
    if (maze.cols <= viewCols) this.cameraX = (maze.cols - viewCols) / 2;
    if (maze.rows <= viewRows) this.cameraY = (maze.rows - viewRows) / 2;
  }

  draw(ctx, state) {
    const { maze, player, explored, visible, wisps, particles } = state;
    const view = this.view;
    ctx.save();
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(view.x - 6, view.y - 6, view.w + 12, view.h + 12);
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    this.drawCells(ctx, state);
    this.drawExitBeacon(ctx, maze);
    this.drawFeatures(ctx, state);
    for (const w of wisps) this.drawWisp(ctx, w, state);
    this.drawPlayer(ctx, player, state);
    particles.draw(ctx, (x, y) => this.worldToScreen(x, y), this.tile);
    this.drawLanternGlow(ctx, player);
    ctx.restore();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(view.x, view.y, view.w, view.h);
  }

  cellKey(x, y) {
    return x + "," + y;
  }

  wallIsKnown(maze, explored, x, y) {
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      if (explored.has(this.cellKey(x + d.x, y + d.y))) return true;
    }
    return explored.has(this.cellKey(x, y));
  }

  drawCells(ctx, state) {
    const { maze, explored, visible } = state;
    const t = this.tile;
    const x0 = Math.max(0, Math.floor(this.cameraX) - 1);
    const y0 = Math.max(0, Math.floor(this.cameraY) - 1);
    const x1 = Math.min(maze.cols - 1, Math.ceil(this.cameraX + this.view.w / t) + 1);
    const y1 = Math.min(maze.rows - 1, Math.ceil(this.cameraY + this.view.h / t) + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const s = this.worldToScreen(x, y);
        const px = s.x - t / 2;
        const py = s.y - t / 2;
        const tile = maze.grid[y][x];
        const key = this.cellKey(x, y);
        const isVisible = visible.has(key);
        const isExplored = explored.has(key);
        if (tile === TILE.WALL) {
          if (this.wallIsKnown(maze, explored, x, y)) this.drawWall(ctx, px, py, t, isVisible || isExplored);
          else {
            ctx.fillStyle = PALETTE.fog;
            ctx.fillRect(px, py, t, t);
          }
          continue;
        }
        if (!isExplored) {
          ctx.fillStyle = PALETTE.fog;
          ctx.fillRect(px, py, t, t);
          continue;
        }
        ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
        if (isVisible) ctx.fillStyle = PALETTE.floorSeen;
        ctx.fillRect(px, py, t, t);
        ctx.strokeStyle = "rgba(120,160,220,0.10)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
        if (!isVisible) {
          ctx.fillStyle = "rgba(3,5,12,0.45)";
          ctx.fillRect(px, py, t, t);
        }
        if (x === maze.checkpoint.x && y === maze.checkpoint.y) this.drawCheckpoint(ctx, s, t);
        if (x === maze.exit.x && y === maze.exit.y) this.drawExitPortal(ctx, s, t, isVisible);
      }
    }
  }

  drawWall(ctx, px, py, t, known) {
    ctx.fillStyle = PALETTE.wallShadow;
    ctx.fillRect(px, py, t, t);
    const inset = Math.max(1, t * 0.03);
    ctx.fillStyle = PALETTE.wall;
    roundRect(ctx, px + inset, py + inset, t - inset * 2, t - inset * 2, Math.max(2, t * 0.07));
    ctx.fill();
    ctx.fillStyle = PALETTE.wallTop;
    roundRect(ctx, px + inset, py + inset, t - inset * 2, t * 0.26, Math.max(2, t * 0.07));
    ctx.fill();
    if (!known) {
      ctx.fillStyle = "rgba(3,5,12,0.4)";
      ctx.fillRect(px, py, t, t);
    }
  }

  drawExitBeacon(ctx, maze) {
    const s = this.worldToScreen(maze.exit.x, maze.exit.y);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.4);
    const grad = ctx.createLinearGradient(s.x, s.y - this.tile * 6, s.x, s.y);
    grad.addColorStop(0, "rgba(46,255,158,0)");
    grad.addColorStop(1, "rgba(46,255,158," + (0.10 + pulse * 0.10).toFixed(3) + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(s.x - this.tile * 0.32, s.y - this.tile * 6, this.tile * 0.64, this.tile * 6);
    const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, this.tile * 1.7);
    glow.addColorStop(0, "rgba(46,255,158,0.35)");
    glow.addColorStop(1, "rgba(46,255,158,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - this.tile * 1.7, s.y - this.tile * 1.7, this.tile * 3.4, this.tile * 3.4);
  }

  drawExitPortal(ctx, s, t, isVisible) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(this.time * 0.7);
    ctx.strokeStyle = PALETTE.exit;
    ctx.lineWidth = Math.max(2, t * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, t * (0.30 + pulse * 0.05), 0, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, t * 0.20, Math.PI, Math.PI * 2.6);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#d9ffef";
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.exit;
    ctx.font = "bold " + Math.max(10, t * 0.30) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", s.x, s.y - t * 0.52);
  }

  drawCheckpoint(ctx, s, t) {
    ctx.strokeStyle = "#57b7ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#57b7ff";
    ctx.font = "bold " + Math.max(9, t * 0.24) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SAFE", s.x, s.y + t * 0.08);
  }

  drawFeatures(ctx, state) {
    const { maze, explored, visible, heldKeys } = state;
    const t = this.tile;
    for (const door of maze.doors) {
      if (!explored.has(this.cellKey(door.x, door.y))) continue;
      const s = this.worldToScreen(door.x, door.y);
      this.drawDoor(ctx, s, t, door, heldKeys.includes(door.id));
    }
    for (const star of maze.stars) {
      if (star.taken || !visible.has(this.cellKey(star.x, star.y))) continue;
      const s = this.worldToScreen(star.x, star.y);
      drawStarShape(ctx, s.x, s.y, t * 0.26, PALETTE.star);
    }
    for (const key of maze.keys) {
      if (key.taken || !visible.has(this.cellKey(key.x, key.y))) continue;
      const s = this.worldToScreen(key.x, key.y);
      this.drawKey(ctx, s, t);
    }
    for (const trap of maze.traps) {
      if (trap.sprung || !visible.has(this.cellKey(trap.x, trap.y))) continue;
      const s = this.worldToScreen(trap.x, trap.y);
      this.drawTrap(ctx, s, t);
    }
  }

  drawDoor(ctx, s, t, door, hasKey) {
    const w = t * 0.82;
    const h = t * 0.9;
    ctx.fillStyle = door.open ? "rgba(176,122,63,0.25)" : PALETTE.door;
    roundRect(ctx, s.x - w / 2, s.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = "#6e4a22";
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x - w / 2, s.y - h / 2, w, h);
    if (!door.open) {
      ctx.fillStyle = hasKey ? PALETTE.key : "#3a2a16";
      ctx.beginPath();
      ctx.arc(s.x, s.y - t * 0.06, t * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(s.x - t * 0.035, s.y, t * 0.07, t * 0.18);
      ctx.fillStyle = "#ffe9c4";
      ctx.font = "bold " + Math.max(9, t * 0.22) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KEY", s.x, s.y - t * 0.58);
    }
  }

  drawKey(ctx, s, t) {
    const bob = Math.sin(this.time * 3 + s.x) * t * 0.05;
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = Math.max(2, t * 0.09);
    ctx.beginPath();
    ctx.arc(s.x - t * 0.10, s.y + bob, t * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x + t * 0.02, s.y + bob);
    ctx.lineTo(s.x + t * 0.30, s.y + bob);
    ctx.moveTo(s.x + t * 0.20, s.y + bob);
    ctx.lineTo(s.x + t * 0.20, s.y + bob + t * 0.14);
    ctx.moveTo(s.x + t * 0.30, s.y + bob);
    ctx.lineTo(s.x + t * 0.30, s.y + bob + t * 0.18);
    ctx.stroke();
    ctx.fillStyle = PALETTE.key;
    ctx.font = "bold " + Math.max(9, t * 0.22) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KEY", s.x, s.y - t * 0.34 + bob);
  }

  drawTrap(ctx, s, t) {
    ctx.fillStyle = "rgba(255,90,90,0.18)";
    ctx.fillRect(s.x - t * 0.4, s.y - t * 0.4, t * 0.8, t * 0.8);
    ctx.fillStyle = PALETTE.trap;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * t * 0.22 - t * 0.08, s.y + t * 0.22);
      ctx.lineTo(s.x + i * t * 0.22, s.y - t * 0.20);
      ctx.lineTo(s.x + i * t * 0.22 + t * 0.08, s.y + t * 0.22);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawWisp(ctx, wisp, state) {
    if (!state.visible.has(this.cellKey(Math.round(wisp.drawX), Math.round(wisp.drawY)))) return;
    const s = this.worldToScreen(wisp.drawX, wisp.drawY);
    const t = this.tile;
    const bob = Math.sin(wisp.phase) * t * 0.06;
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, t * 0.9);
    glow.addColorStop(0, "rgba(255,90,210,0.4)");
    glow.addColorStop(1, "rgba(255,90,210,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - t, s.y + bob - t, t * 2, t * 2);
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bob, t * 0.24, Math.PI, 0);
    ctx.lineTo(s.x + t * 0.24, s.y + bob + t * 0.22);
    ctx.lineTo(s.x + t * 0.10, s.y + bob + t * 0.12);
    ctx.lineTo(s.x, s.y + bob + t * 0.24);
    ctx.lineTo(s.x - t * 0.10, s.y + bob + t * 0.12);
    ctx.lineTo(s.x - t * 0.24, s.y + bob + t * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2b0a24";
    ctx.beginPath();
    ctx.arc(s.x - t * 0.09, s.y + bob - t * 0.03, t * 0.045, 0, Math.PI * 2);
    ctx.arc(s.x + t * 0.09, s.y + bob - t * 0.03, t * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlayer(ctx, player, state) {
    const s = this.worldToScreen(player.drawX, player.drawY);
    const t = this.tile;
    const bob = player.moving ? Math.abs(Math.sin(this.time * 14)) * t * 0.05 : Math.sin(this.time * 2) * t * 0.02;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + t * 0.30, t * 0.24, t * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerDark;
    roundRect(ctx, s.x - t * 0.20, s.y - t * 0.08 - bob, t * 0.40, t * 0.38, t * 0.12);
    ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(s.x, s.y - t * 0.20 - bob, t * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(s.x, s.y - t * 0.20 - bob, t * 0.12, 0, Math.PI * 2);
    ctx.fill();
    const fx = player.facing.x * t * 0.05;
    const fy = player.facing.y * t * 0.04;
    ctx.fillStyle = "#33200a";
    ctx.beginPath();
    ctx.arc(s.x - t * 0.05 + fx, s.y - t * 0.21 - bob + fy, t * 0.025, 0, Math.PI * 2);
    ctx.arc(s.x + t * 0.05 + fx, s.y - t * 0.21 - bob + fy, t * 0.025, 0, Math.PI * 2);
    ctx.fill();
    const lx = s.x + player.facing.x * t * 0.30;
    const ly = s.y + player.facing.y * t * 0.16 - bob;
    ctx.fillStyle = "#ffd94d";
    roundRect(ctx, lx - t * 0.07, ly - t * 0.09, t * 0.14, t * 0.18, 3);
    ctx.fill();
    ctx.strokeStyle = "#8a6420";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lx - t * 0.07, ly - t * 0.09, t * 0.14, t * 0.18);
    if (state.heldKeys.length > 0) {
      ctx.fillStyle = PALETTE.key;
      ctx.font = "bold " + Math.max(10, t * 0.26) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KEY x" + state.heldKeys.length, s.x, s.y - t * 0.58 - bob);
    }
  }

  drawLanternGlow(ctx, player) {
    const s = this.worldToScreen(player.drawX, player.drawY);
    const r = this.tile * 3.2;
    const grad = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, r);
    grad.addColorStop(0, "rgba(255,200,90,0.14)");
    grad.addColorStop(1, "rgba(255,200,90,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStarShape(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
