// Canvas rendering of the maze world: walls, floors, fog of war, the exit beacon,
// doors, lever gates, lamp-oil flasks, keys, stars, traps, wisps and the
// lantern-carrying player whose glow shrinks as the oil burns down.

import { TILE } from "./maze-generator.js";

// Warm high-contrast palette: bright amber corridors on deep violet walls, so the
// maze reads at thumbnail size and stands apart from dark lantern-clone entries.
export const PALETTE = {
  bg: "#171233",
  panel: "#241a45",
  panelEdge: "#7a68b8",
  wall: "#4b3a85",
  wallTop: "#a78ef0",
  wallShadow: "#2c2058",
  floorA: "#e9c979",
  floorB: "#dcb45e",
  floorSeen: "#ffedb0",
  fog: "#2a1e4d",
  fogMist: "#3d2c6e",
  fogEdge: "#b79cff",
  exit: "#00c46a",
  exitBright: "#2eff9e",
  exitDark: "#045c30",
  player: "#ff8c1a",
  playerDark: "#7a3400",
  wisp: "#e83ec8",
  key: "#d99400",
  door: "#8a4b12",
  star: "#e6a817",
  trap: "#e02020",
  portal: "#7b3ff2",
  portalDark: "#3d1478",
  flare: "#ff9d00",
  lever: "#00b8c4",
  leverDark: "#065a61",
  gate: "#5b6b8c",
  gateDark: "#232c42",
  oil: "#ff7a1a",
  oilDark: "#7a3400",
  breadcrumb: "#8a5a00",
  deadEnd: "#e85d04",
  text: "#ffffff",
  muted: "#c9bdf2",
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
    this.drawBreadcrumbTrail(ctx, state);
    this.drawDeadEndWarnings(ctx, state);
    this.drawExitBeacon(ctx, maze);
    this.drawFeatures(ctx, state);
    for (const w of wisps) this.drawWisp(ctx, w, state);
    this.drawPlayer(ctx, player, state);
    particles.draw(ctx, (x, y) => this.worldToScreen(x, y), this.tile);
    this.drawLanternGlow(ctx, player, state.flareTimer > 0, state.lightRadius || 7);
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

  // Unexplored cells are painted as violet mist with drifting motes and a glowing
  // boundary where the fog meets explored ground — fog you can see, never a void.
  paintFogMist(ctx, px, py, t, x, y, explored) {
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(px, py, t, t);
    const seed = ((x * 374761393 + y * 668265263) >>> 8) % 997;
    ctx.fillStyle = PALETTE.fogMist;
    for (let i = 0; i < 3; i++) {
      const mx = px + t * (0.18 + ((seed * (i + 3)) % 60) / 100);
      const my = py + t * (0.2 + ((seed * (i + 7)) % 55) / 100);
      const mr = t * (0.1 + ((seed + i * 13) % 10) / 90);
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(183,156,255,0.20)";
    ctx.lineWidth = Math.max(1, t * 0.03);
    ctx.beginPath();
    ctx.arc(px + t * 0.5, py + t * 0.55, t * 0.26, seed % 3, (seed % 3) + 2.2);
    ctx.stroke();
    // Glowing fog edge: bright rim on any side touching explored ground.
    ctx.strokeStyle = PALETTE.fogEdge;
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath();
    if (explored.has(this.cellKey(x - 1, y))) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + t); }
    if (explored.has(this.cellKey(x + 1, y))) { ctx.moveTo(px + t - 1, py); ctx.lineTo(px + t - 1, py + t); }
    if (explored.has(this.cellKey(x, y - 1))) { ctx.moveTo(px, py + 1); ctx.lineTo(px + t, py + 1); }
    if (explored.has(this.cellKey(x, y + 1))) { ctx.moveTo(px, py + t - 1); ctx.lineTo(px + t, py + t - 1); }
    ctx.stroke();
  }

  // Small dark pill label so every feature names itself at thumbnail size.
  drawLabelPill(ctx, x, y, text, fg) {
    ctx.font = "bold 11px system-ui, sans-serif";
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = "rgba(20,12,44,0.88)";
    roundRect(ctx, x - w / 2, y - 9, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.fillText(text, x, y + 4);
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
          if (this.wallIsKnown(maze, explored, x, y)) this.drawWall(ctx, px, py, t, isVisible || isExplored, x, y);
          else this.paintFogMist(ctx, px, py, t, x, y, explored);
          continue;
        }
        if (!isExplored) {
          this.paintFogMist(ctx, px, py, t, x, y, explored);
          continue;
        }
        ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
        if (isVisible) ctx.fillStyle = PALETTE.floorSeen;
        ctx.fillRect(px, py, t, t);
        ctx.strokeStyle = "rgba(122,78,0,0.18)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
        if (!isVisible) {
          // Remembered corridor: violet memory tint, still clearly a lit path.
          ctx.fillStyle = "rgba(62,44,110,0.30)";
          ctx.fillRect(px, py, t, t);
        }
        if (x === maze.checkpoint.x && y === maze.checkpoint.y) this.drawCheckpoint(ctx, s, t);
        if (x === maze.exit.x && y === maze.exit.y) this.drawExitPortal(ctx, s, t, isVisible);
      }
    }
  }

  drawBreadcrumbTrail(ctx, state) {
    const trail = state.trail;
    if (!trail || trail.cells.length === 0) return;
    const t = this.tile;
    const cells = trail.cells;
    const total = cells.length;
    for (let i = 0; i < total; i++) {
      const c = cells[i];
      if (!state.explored.has(this.cellKey(c.x, c.y))) continue;
      const s = this.worldToScreen(c.x, c.y);
      if (s.x < this.view.x - t || s.x > this.view.x + this.view.w + t) continue;
      if (s.y < this.view.y - t || s.y > this.view.y + this.view.h + t) continue;
      const age = total <= 1 ? 1 : i / (total - 1);
      const alpha = (0.3 + age * 0.7) * (state.visible.has(this.cellKey(c.x, c.y)) ? 1 : 0.65);
      const r = t * (0.09 + age * 0.08);
      ctx.fillStyle = "rgba(122,70,0," + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,243,196," + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      if (i > 0) {
        const prev = cells[i - 1];
        if (Math.abs(prev.x - c.x) + Math.abs(prev.y - c.y) === 1) {
          const ps = this.worldToScreen(prev.x, prev.y);
          ctx.strokeStyle = "rgba(122,70,0," + (alpha * 0.55).toFixed(3) + ")";
          ctx.lineWidth = Math.max(2, t * 0.11);
          ctx.beginPath();
          ctx.moveTo(ps.x, ps.y);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
      }
    }
  }

  drawDeadEndWarnings(ctx, state) {
    const { maze, visible } = state;
    const t = this.tile;
    const pulse = 0.55 + 0.45 * Math.sin(this.time * 4);
    for (const cell of maze.deadEnds) {
      if (!visible.has(this.cellKey(cell.x, cell.y))) continue;
      const starHere = maze.stars.some((s) => !s.taken && s.x === cell.x && s.y === cell.y);
      const s = this.worldToScreen(cell.x, cell.y);
      const r = t * 0.26;
      ctx.strokeStyle = "rgba(232,93,4," + (starHere ? 0.5 : 0.7 + pulse * 0.3).toFixed(3) + ")";
      ctx.lineWidth = Math.max(3, t * 0.1);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x - r, s.y - r);
      ctx.lineTo(s.x + r, s.y + r);
      ctx.moveTo(s.x + r, s.y - r);
      ctx.lineTo(s.x - r, s.y + r);
      ctx.stroke();
      this.drawLabelPill(ctx, s.x, s.y - t * 0.44, starHere ? "DEAD END ★" : "DEAD END", "#ffb84d");
    }
  }

  drawPortalPad(ctx, s, t, pad, isVisible) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2 + pad.pair * 1.7);
    const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, t * 1.1);
    glow.addColorStop(0, "rgba(183,139,255," + (0.30 + pulse * 0.18).toFixed(3) + ")");
    glow.addColorStop(1, "rgba(183,139,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - t * 1.1, s.y - t * 1.1, t * 2.2, t * 2.2);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(this.time * 1.4 + pad.pair);
    ctx.strokeStyle = PALETTE.portal;
    ctx.lineWidth = Math.max(2, t * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, t * (0.32 + pulse * 0.04), 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = "#e6d4ff";
    ctx.beginPath();
    ctx.arc(0, 0, t * 0.22, Math.PI * 0.4, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.portalDark;
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(10, t * 0.26) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(pad.label, s.x, s.y + t * 0.09);
    this.drawLabelPill(ctx, s.x, s.y - t * 0.58, "PORTAL " + pad.label, "#d9c2ff");
  }

  drawLanternFlare(ctx, s, t) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, t * 1.25);
    glow.addColorStop(0, "rgba(255,207,92," + (0.38 + pulse * 0.2).toFixed(3) + ")");
    glow.addColorStop(1, "rgba(255,207,92,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - t * 1.25, s.y - t * 1.25, t * 2.5, t * 2.5);
    ctx.strokeStyle = PALETTE.flare;
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + this.time * 0.6;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * t * 0.20, s.y + Math.sin(a) * t * 0.20);
      ctx.lineTo(s.x + Math.cos(a) * t * (0.30 + pulse * 0.05), s.y + Math.sin(a) * t * (0.30 + pulse * 0.05));
      ctx.stroke();
    }
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.flare;
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.10, 0, Math.PI * 2);
    ctx.fill();
    this.drawLabelPill(ctx, s.x, s.y - t * 0.52, "FLARE", "#ffcf5c");
  }

  drawWall(ctx, px, py, t, known, cellX, cellY) {
    ctx.fillStyle = PALETTE.wallShadow;
    ctx.fillRect(px, py, t, t);
    const inset = Math.max(1, t * 0.03);
    ctx.fillStyle = PALETTE.wall;
    roundRect(ctx, px + inset, py + inset, t - inset * 2, t - inset * 2, Math.max(2, t * 0.07));
    ctx.fill();
    ctx.fillStyle = PALETTE.wallTop;
    roundRect(ctx, px + inset, py + inset, t - inset * 2, t * 0.3, Math.max(2, t * 0.07));
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(px + inset, py + inset, t - inset * 2, Math.max(2, t * 0.06));
    ctx.fillStyle = "rgba(20,12,44,0.4)";
    ctx.fillRect(px + inset, py + t - inset - t * 0.13, t - inset * 2, t * 0.13);
    const mark = ((cellX * 374761393 + cellY * 668265263) >>> 8) % 100;
    if (mark < 13) {
      ctx.strokeStyle = "rgba(10,14,30,0.4)";
      ctx.lineWidth = Math.max(1, t * 0.035);
      ctx.beginPath();
      ctx.moveTo(px + t * 0.3, py + t * 0.34);
      ctx.lineTo(px + t * 0.44, py + t * 0.52);
      ctx.lineTo(px + t * 0.36, py + t * 0.68);
      ctx.stroke();
    } else if (mark >= 55 && mark < 63) {
      ctx.fillStyle = "rgba(64,160,120,0.28)";
      ctx.beginPath();
      ctx.arc(px + t * 0.68, py + t * 0.62, t * 0.07, 0, Math.PI * 2);
      ctx.arc(px + t * 0.78, py + t * 0.54, t * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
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
    ctx.fillStyle = PALETTE.exitDark;
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(this.time * 0.7);
    ctx.strokeStyle = PALETTE.exitBright;
    ctx.lineWidth = Math.max(3, t * 0.11);
    ctx.beginPath();
    ctx.arc(0, 0, t * (0.32 + pulse * 0.05), 0, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, t * 0.21, Math.PI, Math.PI * 2.6);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.12, 0, Math.PI * 2);
    ctx.fill();
    this.drawLabelPill(ctx, s.x, s.y - t * 0.58, "EXIT →", "#2eff9e");
  }

  drawCheckpoint(ctx, s, t) {
    ctx.fillStyle = "rgba(20,80,160,0.85)";
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#57b7ff";
    ctx.lineWidth = Math.max(2, t * 0.06);
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(9, t * 0.22) + "px system-ui, sans-serif";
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
      drawStarShape(ctx, s.x, s.y, t * 0.34, "#ffd94d");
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
    for (const pad of maze.portals) {
      if (!explored.has(this.cellKey(pad.x, pad.y))) continue;
      const s = this.worldToScreen(pad.x, pad.y);
      this.drawPortalPad(ctx, s, t, pad, visible.has(this.cellKey(pad.x, pad.y)));
    }
    for (const flare of maze.flares) {
      if (flare.taken || !visible.has(this.cellKey(flare.x, flare.y))) continue;
      const s = this.worldToScreen(flare.x, flare.y);
      this.drawLanternFlare(ctx, s, t);
    }
    for (const gate of maze.gates) {
      if (!explored.has(this.cellKey(gate.x, gate.y))) continue;
      const s = this.worldToScreen(gate.x, gate.y);
      this.drawLeverGate(ctx, s, t, gate);
    }
    for (const lever of maze.levers) {
      if (!explored.has(this.cellKey(lever.x, lever.y))) continue;
      const s = this.worldToScreen(lever.x, lever.y);
      const gate = maze.gates.find((g) => g.id === lever.id);
      this.drawGateLever(ctx, s, t, lever, gate);
    }
    for (const flask of maze.oils) {
      if (flask.taken || !visible.has(this.cellKey(flask.x, flask.y))) continue;
      const s = this.worldToScreen(flask.x, flask.y);
      this.drawOilFlask(ctx, s, t);
    }
  }

  // A barred gate wears its lever's number and state: cyan bars and
  // "GATE n SHUT" while closed, lifted bars and "GATE n OPEN" once raised.
  drawLeverGate(ctx, s, t, gate) {
    const w = t * 0.92;
    const h = t * 0.92;
    ctx.fillStyle = gate.open ? "rgba(35,44,66,0.35)" : PALETTE.gateDark;
    roundRect(ctx, s.x - w / 2, s.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.lever;
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.strokeRect(s.x - w / 2, s.y - h / 2, w, h);
    const barTop = gate.open ? s.y - h / 2 : s.y - h * 0.28;
    const barBottom = gate.open ? s.y - h * 0.22 : s.y + h * 0.3;
    ctx.strokeStyle = gate.open ? "#9fd8de" : PALETTE.lever;
    ctx.lineWidth = Math.max(2.5, t * 0.09);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * t * 0.24, barTop);
      ctx.lineTo(s.x + i * t * 0.24, barBottom);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(11, t * 0.3) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(gate.id + 1), s.x, s.y + t * 0.42);
    this.drawLabelPill(ctx, s.x, s.y - t * 0.64, gate.open ? "GATE " + (gate.id + 1) + " OPEN" : "GATE " + (gate.id + 1) + " SHUT", gate.open ? "#b8ffe9" : "#8ef2f8");
  }

  // The lever handle leans toward its gate's state and its label names the
  // gate it raises, so the route change is planned, not guessed.
  drawGateLever(ctx, s, t, lever, gate) {
    const open = gate ? gate.open : lever.pulled;
    ctx.fillStyle = PALETTE.leverDark;
    roundRect(ctx, s.x - t * 0.3, s.y + t * 0.14, t * 0.6, t * 0.2, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.lever;
    ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.stroke();
    const lean = open ? t * 0.2 : -t * 0.2;
    ctx.strokeStyle = "#e8fbff";
    ctx.lineWidth = Math.max(3, t * 0.1);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + t * 0.16);
    ctx.lineTo(s.x + lean, s.y - t * 0.24);
    ctx.stroke();
    ctx.fillStyle = open ? "#2eff9e" : "#ff5a5a";
    ctx.beginPath();
    ctx.arc(s.x + lean, s.y - t * 0.28, t * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.5, t * 0.04);
    ctx.stroke();
    this.drawLabelPill(ctx, s.x, s.y - t * 0.56, open ? "LEVER " + (lever.id + 1) + " ✓" : "PULL LEVER " + (lever.id + 1), open ? "#b8ffe9" : "#8ef2f8");
  }

  // Amber oil flask with a bright drop: the refill the shrinking lamp needs.
  drawOilFlask(ctx, s, t) {
    const bob = Math.sin(this.time * 3 + s.y) * t * 0.04;
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, t * 0.65);
    glow.addColorStop(0, "rgba(255,150,40,0.5)");
    glow.addColorStop(1, "rgba(255,150,40,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - t * 0.65, s.y + bob - t * 0.65, t * 1.3, t * 1.3);
    ctx.fillStyle = PALETTE.oil;
    roundRect(ctx, s.x - t * 0.17, s.y - t * 0.14 + bob, t * 0.34, t * 0.44, t * 0.09);
    ctx.fill();
    ctx.strokeStyle = PALETTE.oilDark;
    ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.stroke();
    ctx.fillStyle = PALETTE.oilDark;
    ctx.fillRect(s.x - t * 0.07, s.y - t * 0.26 + bob, t * 0.14, t * 0.13);
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - t * 0.06 + bob);
    ctx.lineTo(s.x + t * 0.08, s.y + t * 0.1 + bob);
    ctx.lineTo(s.x - t * 0.08, s.y + t * 0.1 + bob);
    ctx.closePath();
    ctx.fill();
    this.drawLabelPill(ctx, s.x, s.y - t * 0.5 + bob, "LAMP OIL", "#ffc98a");
  }

  drawDoor(ctx, s, t, door, hasKey) {
    const w = t * 0.86;
    const h = t * 0.94;
    ctx.fillStyle = door.open ? "rgba(138,75,18,0.3)" : PALETTE.door;
    roundRect(ctx, s.x - w / 2, s.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = "#ffd94d";
    ctx.lineWidth = Math.max(2, t * 0.06);
    ctx.strokeRect(s.x - w / 2, s.y - h / 2, w, h);
    if (!door.open) {
      ctx.fillStyle = "#ffd94d";
      ctx.beginPath();
      ctx.arc(s.x, s.y - t * 0.06, t * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(s.x - t * 0.04, s.y, t * 0.08, t * 0.2);
      this.drawLabelPill(ctx, s.x, s.y - t * 0.62, hasKey ? "DOOR — KEY READY" : "LOCKED DOOR", "#ffd94d");
    } else {
      this.drawLabelPill(ctx, s.x, s.y - t * 0.62, "DOOR OPEN", "#ffe9c4");
    }
  }

  drawKey(ctx, s, t) {
    const bob = Math.sin(this.time * 3 + s.x) * t * 0.05;
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, t * 0.7);
    glow.addColorStop(0, "rgba(255,217,77,0.55)");
    glow.addColorStop(1, "rgba(255,217,77,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - t * 0.7, s.y + bob - t * 0.7, t * 1.4, t * 1.4);
    ctx.strokeStyle = "#8a5a00";
    ctx.lineWidth = Math.max(3, t * 0.12);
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
    this.drawLabelPill(ctx, s.x, s.y - t * 0.46 + bob, "KEY", "#ffd94d");
  }

  // Spike traps are unmistakable: a red plate, tall white-tipped spikes, a pulsing
  // warning ring and a label that states the cost.
  drawTrap(ctx, s, t) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    ctx.fillStyle = "#7a0d0d";
    roundRect(ctx, s.x - t * 0.44, s.y - t * 0.4, t * 0.88, t * 0.8, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.trap;
    ctx.lineWidth = Math.max(2, t * 0.06);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = PALETTE.trap;
      ctx.beginPath();
      ctx.moveTo(s.x + i * t * 0.24 - t * 0.1, s.y + t * 0.26);
      ctx.lineTo(s.x + i * t * 0.24, s.y - t * 0.3);
      ctx.lineTo(s.x + i * t * 0.24 + t * 0.1, s.y + t * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(s.x + i * t * 0.24 - t * 0.035, s.y - t * 0.14);
      ctx.lineTo(s.x + i * t * 0.24, s.y - t * 0.3);
      ctx.lineTo(s.x + i * t * 0.24 + t * 0.035, s.y - t * 0.14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(224,32,32," + (0.35 + pulse * 0.4).toFixed(3) + ")";
    ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * (0.5 + pulse * 0.08), 0, Math.PI * 2);
    ctx.stroke();
    this.drawLabelPill(ctx, s.x, s.y - t * 0.62, "SPIKES +5s", "#ff8a8a");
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
    // Fading ghost trail behind the wisp so its hunt direction reads at a glance.
    for (let g = 2; g >= 1; g--) {
      const gx = s.x - (wisp.toX - wisp.fromX) * t * 0.16 * g;
      const gy = s.y + bob - (wisp.toY - wisp.fromY) * t * 0.16 * g;
      ctx.fillStyle = "rgba(232,62,200," + (0.28 - g * 0.08).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(gx, gy, t * (0.3 - g * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bob, t * 0.31, Math.PI, 0);
    ctx.lineTo(s.x + t * 0.31, s.y + bob + t * 0.28);
    ctx.lineTo(s.x + t * 0.13, s.y + bob + t * 0.15);
    ctx.lineTo(s.x, s.y + bob + t * 0.3);
    ctx.lineTo(s.x - t * 0.13, s.y + bob + t * 0.15);
    ctx.lineTo(s.x - t * 0.31, s.y + bob + t * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x - t * 0.11, s.y + bob - t * 0.04, t * 0.07, 0, Math.PI * 2);
    ctx.arc(s.x + t * 0.11, s.y + bob - t * 0.04, t * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b0a24";
    ctx.beginPath();
    ctx.arc(s.x - t * 0.11, s.y + bob - t * 0.03, t * 0.035, 0, Math.PI * 2);
    ctx.arc(s.x + t * 0.11, s.y + bob - t * 0.03, t * 0.035, 0, Math.PI * 2);
    ctx.fill();
    this.drawLabelPill(ctx, s.x, s.y + bob - t * 0.52, "WISP +10s", "#ff9ae6");
  }

  drawPlayer(ctx, player, state) {
    const s = this.worldToScreen(player.drawX, player.drawY);
    const t = this.tile * 1.5;
    const bob = player.moving ? Math.abs(Math.sin(this.time * 14)) * t * 0.05 : Math.sin(this.time * 2) * t * 0.02;
    // Lantern ring + white outline so the player is unmistakable at any size.
    ctx.strokeStyle = "rgba(255,157,0,0.85)";
    ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(1.5, t * 0.03);
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.47, 0, Math.PI * 2);
    ctx.stroke();
    // Direction chevron pointing the way the lantern-bearer faces.
    const cx = s.x + player.facing.x * t * 0.52;
    const cy = s.y + player.facing.y * t * 0.52;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(player.facing.y, player.facing.x));
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(t * 0.12, 0);
    ctx.lineTo(-t * 0.08, -t * 0.09);
    ctx.lineTo(-t * 0.08, t * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(40,20,0,0.35)";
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
    this.drawLabelPill(ctx, s.x, s.y - t * 0.62 - bob, "YOU", "#ffffff");
    if (state.heldKeys.length > 0) {
      this.drawLabelPill(ctx, s.x, s.y + t * 0.62, "KEY x" + state.heldKeys.length, "#ffd94d");
    }
  }

  // The lantern glow tracks the oil-fed light radius, so a shrinking lamp is
  // something the player sees closing in, not just a number on the HUD.
  drawLanternGlow(ctx, player, flareLit, lightRadius) {
    const s = this.worldToScreen(player.drawX, player.drawY);
    const r = this.tile * (flareLit ? 5.6 : 1.6 + lightRadius * 0.24);
    const grad = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, r);
    grad.addColorStop(0, flareLit ? "rgba(255,214,110,0.26)" : "rgba(255,200,90,0.14)");
    grad.addColorStop(1, "rgba(255,200,90,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    if (flareLit) {
      ctx.strokeStyle = "rgba(255,207,92,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, this.tile * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  ctx.strokeStyle = "#7a4a00";
  ctx.lineWidth = Math.max(1.5, radius * 0.14);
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
  ctx.stroke();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
