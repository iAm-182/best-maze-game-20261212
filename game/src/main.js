// Lumen Labyrinth: game orchestration — states, fog of war, pickups, hazards,
// scoring, level flow, and deterministic screenshot scenes for the entry photos.

import { generateMaze, shortestPath, floodDistances, isWalkable, TILE, countOpenNeighbours } from "./maze-generator.js";
import { levelFor, parTimeSeconds, ratingFor } from "./levels.js";
import { Player } from "./player.js";
import { Wisp, trapAt, TRAP_TIME_PENALTY, WISP_TIME_PENALTY } from "./hazards.js";
import { MazeRenderer, PALETTE, roundRect } from "./renderer.js";
import { drawMinimap, exploredPercent } from "./minimap.js";
import { drawTopBar, drawObjectivePanel, drawMenuOverlay, drawPauseOverlay, drawFinishOverlay, drawButton, formatTime } from "./hud.js";
import { InputHandler } from "./input.js";
import { SoundBank } from "./audio.js";
import { ParticleSystem } from "./particles.js";

const W = 1280;
const H = 800;
const TOP_BAR = { x: 16, y: 12, w: 1248, h: 76 };
const MAZE_VIEW = { x: 16, y: 100, w: 916, h: 688 };
const MINIMAP_RECT = { x: 948, y: 100, w: 316, h: 380 };
const OBJECTIVE_RECT = { x: 948, y: 492, w: 316, h: 296 };
const VIEW_RADIUS = 7;

const canvas = document.getElementById("game");
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const renderer = new MazeRenderer();
const sounds = new SoundBank();
const particles = new ParticleSystem();

const state = {
  mode: "menu",
  levelIndex: 0,
  level: levelFor(0),
  maze: null,
  player: null,
  wisps: [],
  explored: new Set(),
  visible: new Set(),
  heldKeys: [],
  starsGot: 0,
  score: 0,
  bestScore: 0,
  elapsed: 0,
  message: "",
  messageColor: PALETTE.text,
  messageTimer: 0,
  respawn: { x: 1, y: 1 },
  invulnerable: 0,
  finishRating: "C",
  finishExplored: 0,
  levelScore: 0,
  helpOpen: false,
  bumpCooldown: 0,
};

state.particles = particles;

let hoveredButtonId = null;
let lastTimestamp = 0;

function openDoorSet(includeHeldKeys) {
  const set = new Set();
  for (const d of state.maze.doors) {
    if (d.open) set.add(d.x + "," + d.y);
    else if (includeHeldKeys && state.heldKeys.includes(d.id)) set.add(d.x + "," + d.y);
  }
  return set;
}

function computeVisible() {
  const maze = state.maze;
  const dist = floodDistances(maze.grid, maze.cols, maze.rows, { x: state.player.cellX, y: state.player.cellY }, openDoorSet(false));
  const visible = new Set();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y][x] >= 0 && dist[y][x] <= VIEW_RADIUS) visible.add(x + "," + y);
    }
  }
  state.visible = visible;
  for (const key of visible) state.explored.add(key);
}

function revealAround(cell, radius) {
  const maze = state.maze;
  const dist = floodDistances(maze.grid, maze.cols, maze.rows, cell, openDoorSet(true));
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y][x] >= 0 && dist[y][x] <= radius) state.explored.add(x + "," + y);
    }
  }
}

function startLevel(index) {
  state.levelIndex = index;
  state.level = levelFor(index);
  state.maze = generateMaze(state.level);
  state.player = new Player(state.maze.start);
  state.wisps = state.maze.wispSpawns.map((s, i) => new Wisp(s, 2.6 + index * 0.25 + i * 0.2));
  state.explored = new Set();
  state.visible = new Set();
  state.heldKeys = [];
  state.starsGot = 0;
  state.elapsed = 0;
  state.respawn = { ...state.maze.start };
  state.invulnerable = 0;
  state.message = "";
  particles.clear();
  renderer.layoutFor(state.maze, MAZE_VIEW);
  renderer.snapCamera(state.player, state.maze);
  computeVisible();
  state.mode = "playing";
  announce("Level " + (index + 1) + ": " + state.level.name + ". Find the exit.");
}

function canEnter(x, y) {
  const maze = state.maze;
  if (!maze.grid[y] || maze.grid[y][x] === undefined) return false;
  if (maze.grid[y][x] === TILE.DOOR) {
    const door = maze.doors.find((d) => d.x === x && d.y === y);
    if (door && !door.open) {
      if (state.heldKeys.includes(door.id)) {
        door.open = true;
        state.heldKeys = state.heldKeys.filter((k) => k !== door.id);
        state.score += 75;
        sounds.door();
        showMessage("Door unlocked! +75", PALETTE.key);
        particles.burst(x, y, ["#ffd94d", "#b07a3f", "#ffffff"], 22, 3);
        return true;
      }
      if (state.bumpCooldown <= 0) {
        sounds.bump();
        showMessage("Locked! Find the golden key first.", PALETTE.key);
        state.bumpCooldown = 0.6;
      }
      return false;
    }
  }
  return isWalkable(maze.grid, x, y, openDoorSet(false));
}

function onArriveCell(x, y) {
  const maze = state.maze;
  sounds.step();
  computeVisible();

  for (const star of maze.stars) {
    if (!star.taken && star.x === x && star.y === y) {
      star.taken = true;
      state.starsGot++;
      state.score += 100;
      sounds.star();
      showMessage("Star collected! +100 (" + state.starsGot + "/" + maze.stars.length + ")", PALETTE.star);
      particles.burst(x, y, ["#ffe066", "#ffffff", "#ffd94d"], 20, 3);
    }
  }
  for (const key of maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      state.heldKeys.push(key.id);
      state.score += 50;
      sounds.key();
      showMessage("Golden key! Carry it to the locked door. +50", PALETTE.key);
      particles.burst(x, y, ["#ffd94d", "#ffffff"], 18, 3);
    }
  }
  const trap = trapAt(maze.traps, x, y);
  if (trap && state.invulnerable <= 0) {
    trap.sprung = true;
    state.elapsed += TRAP_TIME_PENALTY;
    sounds.trap();
    renderer.addShake(9);
    showMessage("Spike trap! +" + TRAP_TIME_PENALTY + "s — back to the safe point.", PALETTE.trap);
    particles.burst(x, y, ["#ff5a5a", "#ffffff"], 24, 4);
    state.player.teleportTo(state.respawn);
    state.invulnerable = 1.2;
    computeVisible();
    return;
  }
  if (x === maze.checkpoint.x && y === maze.checkpoint.y && (state.respawn.x !== x || state.respawn.y !== y)) {
    state.respawn = { x, y };
    sounds.checkpoint();
    showMessage("Safe point reached. Wisps and traps send you back here.", "#57b7ff");
    particles.burst(x, y, ["#57b7ff", "#ffffff"], 16, 2.5);
  }
  if (x === maze.exit.x && y === maze.exit.y) {
    finishLevel();
    return;
  }
  const open = countOpenNeighbours(maze.grid, x, y);
  if (open === 1 && !(x === maze.start.x && y === maze.start.y)) {
    sounds.bump();
    showMessage("Dead end. The lantern dims — turn back.", PALETTE.muted);
    particles.burst(x, y, ["#9fb2d8"], 6, 1.2);
  }
}

function finishLevel() {
  const maze = state.maze;
  const par = parTimeSeconds(state.level, maze.solution.length);
  state.finishRating = ratingFor(state.elapsed, state.player.moves, state.starsGot, maze.stars.length, par);
  state.finishExplored = exploredPercent(state);
  const timeBonus = Math.max(0, Math.round((par * 2 - state.elapsed) * 5));
  const exploreBonus = state.finishExplored * 2;
  const ratingBonus = { S: 300, A: 200, B: 100, C: 40 }[state.finishRating];
  state.levelScore = 200 + timeBonus + exploreBonus + ratingBonus;
  state.score += state.levelScore;
  if (state.score > state.bestScore) state.bestScore = state.score;
  state.mode = "finished";
  sounds.win();
  particles.confetti(maze.exit.x, maze.exit.y);
  particles.confetti(state.player.cellX, state.player.cellY);
  announce("You escaped in " + formatTime(state.elapsed) + " with rating " + state.finishRating + ".");
}

function showMessage(text, color) {
  state.message = text;
  state.messageColor = color || PALETTE.text;
  state.messageTimer = 4.5;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function update(dt) {
  renderer.time += 0;
  particles.update(dt);
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = "";
  }
  if (state.bumpCooldown > 0) state.bumpCooldown -= dt;
  if (state.mode !== "playing") {
    renderer.updateCamera(state.player, state.maze, dt);
    return;
  }
  state.elapsed += dt;
  if (state.invulnerable > 0) state.invulnerable -= dt;
  state.player.update(dt, canEnter, onArriveCell);
  computeVisible();
  for (const wisp of state.wisps) {
    wisp.update(dt, state.maze, { x: state.player.cellX, y: state.player.cellY }, openDoorSet(false));
    if (state.invulnerable <= 0 && wisp.touches(state.player)) {
      state.elapsed += WISP_TIME_PENALTY;
      sounds.caught();
      renderer.addShake(11);
      showMessage("The wisp caught you! +" + WISP_TIME_PENALTY + "s — back to the safe point.", PALETTE.wisp);
      particles.burst(state.player.cellX, state.player.cellY, ["#ff5ad2", "#ffffff"], 26, 4);
      state.player.teleportTo(state.respawn);
      state.invulnerable = 1.6;
      computeVisible();
    }
  }
  renderer.updateCamera(state.player, state.maze, dt);
}

function currentButtons() {
  const cx = W / 2;
  if (state.mode === "menu") {
    if (state.helpOpen) return [{ id: "close-help", label: "Back", primary: true, rect: { x: cx - 130, y: 600, w: 260, h: 56 } }];
    return [
      { id: "play", label: "▶  Play", primary: true, rect: { x: cx - 150, y: 360, w: 300, h: 62 } },
      { id: "help", label: "How to Play", primary: false, rect: { x: cx - 150, y: 438, w: 300, h: 56 } },
      { id: "level3", label: "Jump to Level 3 (Wisp!)", primary: false, rect: { x: cx - 150, y: 508, w: 300, h: 56 } },
    ];
  }
  if (state.mode === "paused") {
    return [
      { id: "resume", label: "Resume", primary: true, rect: { x: cx - 140, y: 340, w: 280, h: 58 } },
      { id: "restart", label: "Restart Level", primary: false, rect: { x: cx - 140, y: 414, w: 280, h: 54 } },
      { id: "menu", label: "Main Menu", primary: false, rect: { x: cx - 140, y: 482, w: 280, h: 54 } },
    ];
  }
  if (state.mode === "finished") {
    return [
      { id: "next", label: "Next Level →", primary: true, rect: { x: cx - 300, y: 640, w: 280, h: 58 } },
      { id: "replay", label: "Replay Level", primary: false, rect: { x: cx + 20, y: 640, w: 280, h: 58 } },
    ];
  }
  return [];
}

function drawHelpPanel() {
  ctx.fillStyle = "rgba(5,8,18,0.88)";
  ctx.fillRect(0, 0, W, H);
  const panel = { x: W / 2 - 380, y: 110, w: 760, h: 470 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillText("HOW TO PLAY", W / 2, panel.y + 58);
  ctx.textAlign = "left";
  ctx.font = "19px system-ui, sans-serif";
  const lines = [
    ["Move", "Arrow keys / WASD, or click a corridor to walk there."],
    ["Goal", "Reach the glowing green EXIT portal. Its light pillar"],
    ["", "shows through the fog — follow it, but the maze twists."],
    ["Map", "The map fills in as you explore. The green arrow points"],
    ["", "toward the exit until you have seen it."],
    ["Keys", "Golden keys open locked doors blocking the way out."],
    ["Stars", "Worth +100 each, hidden in dead ends. Detours pay."],
    ["Danger", "Spike traps cost +5s. Wisps hunt you: a catch costs"],
    ["", "+10s and sends you back to the blue SAFE point."],
    ["Score", "Fast, thorough escapes earn S ratings and bonus points."],
  ];
  let y = panel.y + 104;
  for (const [label, text] of lines) {
    ctx.fillStyle = PALETTE.exit;
    ctx.font = "bold 19px system-ui, sans-serif";
    ctx.fillText(label, panel.x + 44, y);
    ctx.fillStyle = PALETTE.text;
    ctx.font = "19px system-ui, sans-serif";
    ctx.fillText(text, panel.x + 150, y);
    y += 30;
  }
  for (const b of currentButtons()) drawButton(ctx, b.rect, b.label, hoveredButtonId === b.id, b.primary);
}

function draw() {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, W, H);
  if (state.maze) {
    renderer.draw(ctx, state);
    drawTopBar(ctx, TOP_BAR, state);
    drawMinimap(ctx, MINIMAP_RECT, state);
    drawObjectivePanel(ctx, OBJECTIVE_RECT, state);
  }
  const buttons = currentButtons();
  if (state.mode === "menu") {
    if (state.helpOpen) drawHelpPanel();
    else drawMenuOverlay(ctx, W, H, buttons, hoveredButtonId, state);
  } else if (state.mode === "paused") {
    drawPauseOverlay(ctx, W, H, buttons, hoveredButtonId);
  } else if (state.mode === "finished") {
    drawFinishOverlay(ctx, W, H, state, buttons, hoveredButtonId);
  }
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function activateButton(id) {
  sounds.ensureContext();
  sounds.click();
  if (id === "play") {
    state.score = 0;
    startLevel(0);
  } else if (id === "level3") {
    state.score = 0;
    startLevel(2);
  } else if (id === "help") {
    state.helpOpen = true;
  } else if (id === "close-help") {
    state.helpOpen = false;
  } else if (id === "resume") {
    state.mode = "playing";
  } else if (id === "restart" || id === "replay") {
    startLevel(state.levelIndex);
  } else if (id === "next") {
    startLevel(state.levelIndex + 1);
  } else if (id === "menu") {
    state.mode = "menu";
    state.helpOpen = false;
    startLevel(state.levelIndex);
    state.mode = "menu";
  }
}

const input = new InputHandler(canvas, {
  onDirection(dir) {
    if (state.mode === "playing") state.player.setHeldDirection(dir);
  },
  onPause() {
    if (state.mode === "playing") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "playing";
  },
  onRestart() {
    if (state.mode === "playing" || state.mode === "paused" || state.mode === "finished") startLevel(state.levelIndex);
  },
  onMute() {
    const muted = sounds.toggleMute();
    showMessage(muted ? "Sound off." : "Sound on.", PALETTE.muted);
  },
  onConfirm() {
    const buttons = currentButtons();
    if (buttons.length > 0) activateButton(buttons[0].id);
  },
  onMouseMove(x, y) {
    hoveredButtonId = null;
    for (const b of currentButtons()) {
      if (x >= b.rect.x && x <= b.rect.x + b.rect.w && y >= b.rect.y && y <= b.rect.y + b.rect.h) hoveredButtonId = b.id;
    }
    canvas.style.cursor = hoveredButtonId ? "pointer" : "default";
  },
  onClick(x, y) {
    sounds.ensureContext();
    for (const b of currentButtons()) {
      if (x >= b.rect.x && x <= b.rect.x + b.rect.w && y >= b.rect.y && y <= b.rect.y + b.rect.h) {
        activateButton(b.id);
        return;
      }
    }
    if (state.mode !== "playing") return;
    if (x < MAZE_VIEW.x || x > MAZE_VIEW.x + MAZE_VIEW.w || y < MAZE_VIEW.y || y > MAZE_VIEW.y + MAZE_VIEW.h) return;
    const cell = renderer.screenToCell(x, y);
    if (!state.explored.has(cell.x + "," + cell.y)) {
      showMessage("That part of the maze is still in fog.", PALETTE.muted);
      return;
    }
    const path = shortestPath(state.maze.grid, state.maze.cols, state.maze.rows, { x: state.player.cellX, y: state.player.cellY }, cell, openDoorSet(true));
    if (path.length > 1) {
      state.player.queuePath(path.slice(1));
      sounds.click();
    }
  },
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + "px";
  canvas.style.height = Math.floor(H * scale) + "px";
  canvas.style.left = Math.floor((window.innerWidth - W * scale) / 2) + "px";
  canvas.style.top = Math.floor((window.innerHeight - H * scale) / 2) + "px";
  canvas.style.position = "fixed";
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

function exploreAlongPath(path, uptoIndex) {
  for (let i = 0; i <= uptoIndex && i < path.length; i++) revealAround(path[i], VIEW_RADIUS);
}

function setupShotScene(name) {
  if (name === "cover") {
    startLevel(1);
    const path = state.maze.solution;
    const at = Math.floor(path.length * 0.48);
    exploreAlongPath(path, at);
    const key = state.maze.keys[0];
    if (key) {
      const keyPath = shortestPath(state.maze.grid, state.maze.cols, state.maze.rows, state.maze.start, key, openDoorSet(true));
      exploreAlongPath(keyPath, keyPath.length - 1);
      key.taken = true;
      state.heldKeys = [key.id];
      state.score += 50;
    }
    revealAround(state.maze.exit, 4);
    for (const s of state.maze.stars) revealAround(s, 4);
    for (const d of state.maze.doors) revealAround(d, 5);
    state.player.teleportTo(path[at]);
    state.player.moves = at + 14;
    state.elapsed = 47.3;
    state.starsGot = 2;
    state.score += 200;
    state.maze.stars.slice(0, 2).forEach((s) => { s.taken = true; });
    computeVisible();
    renderer.snapCamera(state.player, state.maze);
    showMessage("Golden key held — the locked door is ahead!", PALETTE.key);
  } else if (name === "keydoor") {
    startLevel(2);
    const path = state.maze.solution;
    const door = state.maze.doors[0];
    let at = Math.floor(path.length * 0.6);
    if (door) {
      const idx = path.findIndex((c) => c.x === door.x && c.y === door.y);
      if (idx > 2) at = idx - 2;
    }
    exploreAlongPath(path, at);
    const key = state.maze.keys[0];
    if (key) {
      const keyPath = shortestPath(state.maze.grid, state.maze.cols, state.maze.rows, state.maze.start, key, openDoorSet(true));
      exploreAlongPath(keyPath, keyPath.length - 1);
      key.taken = true;
      state.heldKeys = [key.id];
      state.score += 50;
    }
    revealAround(state.maze.exit, 4);
    for (const s of state.maze.stars) revealAround(s, 4);
    state.player.teleportTo(path[at]);
    state.player.moves = at + 21;
    state.elapsed = 83.6;
    state.starsGot = 3;
    state.score += 300;
    state.maze.stars.slice(0, 3).forEach((s) => { s.taken = true; });
    if (state.wisps[0]) {
      const near = path[Math.max(0, at - 4)];
      state.wisps[0].cellX = near.x;
      state.wisps[0].cellY = near.y;
      state.wisps[0].drawX = near.x;
      state.wisps[0].drawY = near.y;
      state.wisps[0].fromX = near.x;
      state.wisps[0].fromY = near.y;
      state.wisps[0].toX = near.x;
      state.wisps[0].toY = near.y;
      revealAround(near, VIEW_RADIUS);
    }
    computeVisible();
    renderer.snapCamera(state.player, state.maze);
    showMessage("The wisp is hunting you!", PALETTE.wisp);
  } else if (name === "finish") {
    startLevel(1);
    exploreAlongPath(state.maze.solution, state.maze.solution.length - 1);
    state.player.teleportTo(state.maze.exit);
    state.player.moves = state.maze.solution.length + 18;
    state.elapsed = 58.4;
    state.starsGot = 3;
    state.score = 350;
    state.maze.stars.slice(0, 3).forEach((s) => { s.taken = true; });
    for (const d of state.maze.doors) d.open = true;
    computeVisible();
    renderer.snapCamera(state.player, state.maze);
    finishLevel();
  } else if (name === "menu") {
    startLevel(2);
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) state.explored.add(x + "," + y);
    }
    state.elapsed = 32.1;
    state.player.moves = 41;
    state.starsGot = 2;
    state.score = 250;
    computeVisible();
    renderer.snapCamera(state.player, state.maze);
    state.mode = "menu";
    state.bestScore = 1250;
  }
}

const shotName = new URLSearchParams(window.location.search).get("shot");
if (shotName) {
  setupShotScene(shotName);
} else {
  startLevel(0);
  state.mode = "menu";
}
requestAnimationFrame(frame);
