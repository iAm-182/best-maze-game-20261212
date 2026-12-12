// Heads-up display: the timed, counted run across the top, the objective panel,
// and the menu, pause and finish overlays.

import { PALETTE, roundRect, drawStarShape } from "./renderer.js";

export function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const tenth = Math.floor((total * 10) % 10);
  return m + ":" + String(s).padStart(2, "0") + "." + tenth;
}

export function drawTopBar(ctx, rect, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", rect.x + 18, rect.y + 42);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText("LEVEL " + (state.levelIndex + 1) + " · " + state.level.name.toUpperCase(), rect.x + 20, rect.y + 64);

  drawStat(ctx, rect.x + 430, rect.y + 10, "TIME", formatTime(state.elapsed), "#ffffff");
  drawStat(ctx, rect.x + 590, rect.y + 10, "MOVES", String(state.player.moves), "#ffffff");
  drawStat(ctx, rect.x + 740, rect.y + 10, "STARS", state.starsGot + " / " + state.maze.stars.length, PALETTE.star);
  drawStat(ctx, rect.x + 890, rect.y + 10, "SCORE", String(state.score), PALETTE.exit);
  drawStat(ctx, rect.x + 1040, rect.y + 10, "KEYS", state.heldKeys.length > 0 ? "KEY x" + state.heldKeys.length : "—", PALETTE.key);
}

function drawStat(ctx, x, y, label, value, color) {
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(label, x, y + 16);
  ctx.fillStyle = color;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText(value, x, y + 50);
}

export function drawObjectivePanel(ctx, rect, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("OBJECTIVE", rect.x + 16, rect.y + 32);

  ctx.font = "17px system-ui, sans-serif";
  let y = rect.y + 60;
  const line = (text, color) => {
    ctx.fillStyle = color || PALETTE.text;
    ctx.fillText(text, rect.x + 16, y);
    y += 23;
  };
  const lockedDoors = state.maze.doors.filter((d) => !d.open).length;
  if (lockedDoors > 0 && state.heldKeys.length === 0) {
    line("Find the golden KEY", PALETTE.key);
    line("to open the locked door.", PALETTE.muted);
  } else if (lockedDoors > 0) {
    line("Key held — unlock the door!", PALETTE.key);
    line("Walk into it to open it.", PALETTE.muted);
  } else {
    line("Reach the glowing EXIT", PALETTE.exit);
    line("portal to escape.", PALETTE.muted);
  }
  y += 6;
  line("Stars reward detours: " + state.starsGot + "/" + state.maze.stars.length, PALETTE.star);
  if (state.maze.traps.length > 0) line("Spike traps cost +5s.", PALETTE.trap);
  if (state.wisps.length > 0) line("A wisp catch costs +10s", PALETTE.wisp);
  if (state.wisps.length > 0) line("and sends you to SAFE.", PALETTE.muted);
  y += 8;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "15px system-ui, sans-serif";
  const controls = [
    "Arrows / WASD — move",
    "Click a corridor — walk there",
    "P pause · R restart · M mute",
  ];
  for (const c of controls) {
    ctx.fillText(c, rect.x + 16, y);
    y += 20;
  }
  if (state.message) {
    y += 6;
    ctx.fillStyle = state.messageColor || PALETTE.text;
    ctx.font = "bold 17px system-ui, sans-serif";
    wrapText(ctx, state.message, rect.x + 16, y, rect.w - 32, 22);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      cy += lineHeight;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export function drawButton(ctx, rect, label, hovered, primary) {
  ctx.fillStyle = primary ? (hovered ? "#37e08f" : PALETTE.exit) : hovered ? "#2b3a63" : "#1d2745";
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = primary ? "#0a5c38" : PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = primary ? "#04240f" : PALETTE.text;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 8);
}

export function drawMenuOverlay(ctx, w, h, buttons, hoveredId, state) {
  ctx.fillStyle = "rgba(5,8,18,0.82)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.exit;
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", w / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText("Explore the fog. Find the key. Dodge the wisp. Reach the light.", w / 2, 232);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText("Every maze is seeded and timed. Stars reward detours — traps and wisps punish wrong turns.", w / 2, 264);

  drawStarShape(ctx, w / 2 - 455, 310, 15, PALETTE.star);
  drawStarShape(ctx, w / 2 + 455, 310, 15, PALETTE.star);
  ctx.fillStyle = PALETTE.key;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("7 LEVELS · KEYS & DOORS · WISPS · SPIKE TRAPS · A MAP THAT FILLS AS YOU GO", w / 2, 316);

  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Keyboard: Arrows / WASD · Mouse: click a corridor to walk there · P pause · R restart", w / 2, h - 60);
  if (state.bestScore > 0) {
    ctx.fillStyle = PALETTE.star;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("Best score this session: " + state.bestScore, w / 2, h - 92);
  }
}

export function drawPauseOverlay(ctx, w, h, buttons, hoveredId) {
  ctx.fillStyle = "rgba(5,8,18,0.78)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText("PAUSED", w / 2, 260);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "19px system-ui, sans-serif";
  ctx.fillText("The maze waits. Your timer is stopped.", w / 2, 298);
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);
}

export function drawFinishOverlay(ctx, w, h, state, buttons, hoveredId) {
  ctx.fillStyle = "rgba(5,8,18,0.72)";
  ctx.fillRect(0, 0, w, h);
  const panel = { x: w / 2 - 330, y: 120, w: 660, h: 470 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.exit;
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText("YOU ESCAPED!", w / 2, panel.y + 70);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "19px system-ui, sans-serif";
  ctx.fillText("Level " + (state.levelIndex + 1) + " · " + state.level.name + " cleared", w / 2, panel.y + 104);

  ctx.fillStyle = PALETTE.star;
  ctx.font = "bold 84px system-ui, sans-serif";
  ctx.fillText(state.finishRating, w / 2, panel.y + 196);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText("RATING", w / 2, panel.y + 222);

  const rows = [
    ["Time", formatTime(state.elapsed)],
    ["Moves", String(state.player.moves)],
    ["Stars", state.starsGot + " / " + state.maze.stars.length],
    ["Map explored", state.finishExplored + "%"],
    ["Level score", "+" + state.levelScore],
    ["Total score", String(state.score)],
  ];
  let y = panel.y + 262;
  ctx.font = "20px system-ui, sans-serif";
  for (const [label, value] of rows) {
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, panel.x + 90, y);
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.text;
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText(value, panel.x + panel.w - 90, y);
    ctx.font = "20px system-ui, sans-serif";
    y += 30;
  }
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);
}
