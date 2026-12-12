// Heads-up display: the timed, counted run across the top, the objective panel,
// and the menu, pause and finish overlays.

import { PALETTE, roundRect, drawStarShape } from "./renderer.js";
import { DEAD_END_WARNING_STEPS } from "./route-tools.js";
import { parTimeSeconds } from "./levels.js";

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
  ctx.font = "bold 27px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", rect.x + 18, rect.y + 36);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("LEVEL " + (state.levelIndex + 1) + " OF 7 · " + state.level.name.toUpperCase(), rect.x + 20, rect.y + 58);
  drawLevelPips(ctx, rect.x + 316, rect.y + 40, state.levelIndex);

  drawStat(ctx, rect.x + 520, rect.y + 10, "TIME", formatTime(state.elapsed), "#ffffff");
  drawStat(ctx, rect.x + 650, rect.y + 10, "MOVES", String(state.player.moves), "#ffffff");
  drawStat(ctx, rect.x + 770, rect.y + 10, "WRONG TURNS", String(state.stats.wrongTurns), "#ffb84d");
  drawStat(ctx, rect.x + 920, rect.y + 10, "STARS", state.starsGot + " / " + state.maze.stars.length, "#ffd94d");
  drawStat(ctx, rect.x + 1040, rect.y + 10, "SCORE", String(state.score), "#2eff9e");
  drawStat(ctx, rect.x + 1150, rect.y + 10, "KEYS", state.heldKeys.length > 0 ? "KEY x" + state.heldKeys.length : "—", "#ffd94d");
  if (state.flareTimer > 0) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffcf5c";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText("FLARE " + Math.ceil(state.flareTimer) + "s", rect.x + 316, rect.y + 70);
  }
}

// Seven numbered pips: cleared levels amber, the current level green and ringed,
// upcoming levels outlined — campaign depth readable in one glance.
export function drawLevelPips(ctx, x, y, currentIndex) {
  ctx.textAlign = "center";
  for (let i = 0; i < 7; i++) {
    const cx = x + i * 26;
    ctx.beginPath();
    ctx.arc(cx, y, 10, 0, Math.PI * 2);
    if (i < currentIndex) {
      ctx.fillStyle = "#ffb84d";
      ctx.fill();
    } else if (i === currentIndex) {
      ctx.fillStyle = "#2eff9e";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = PALETTE.muted;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = i <= currentIndex ? "#1d1440" : PALETTE.muted;
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText(String(i + 1), cx, y + 4);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.fillText("LEVELS", x + 78, y - 16);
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

  ctx.font = "16px system-ui, sans-serif";
  let y = rect.y + 58;
  const line = (text, color) => {
    ctx.fillStyle = color || PALETTE.text;
    ctx.fillText(text, rect.x + 16, y);
    y += 21;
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
  y += 4;
  line("Stars reward detours: " + state.starsGot + "/" + state.maze.stars.length, PALETTE.star);
  const par = parTimeSeconds(state.level, state.maze.solution.length);
  const pace = state.elapsed <= par ? "on pace for par" : "behind par";
  line("Par " + formatTime(par) + " — " + pace + ".", state.elapsed <= par ? PALETTE.exit : PALETTE.muted);
  if (state.maze.portals.length > 0) line("Violet portals swap your route.", PALETTE.portal);
  if (state.flareTimer > 0) line("Flare lit — fog back " + Math.ceil(state.flareTimer) + "s!", PALETTE.flare);
  else if (state.maze.flares.some((f) => !f.taken)) line("Flares push the fog back.", PALETTE.flare);
  line("Wrong turns: " + state.stats.wrongTurns + " (+2s each)", "#ffb84d");
  if (state.deadEndSteps >= 0 && state.deadEndSteps <= DEAD_END_WARNING_STEPS) line("Dead end near — amber ✕ warns!", "#ffb84d");
  if (state.maze.traps.length > 0 && state.wisps.length > 0) line("Traps +5s · wisp +10s → SAFE.", PALETTE.trap);
  else if (state.maze.traps.length > 0) line("Spike traps cost +5s.", PALETTE.trap);
  else if (state.wisps.length > 0) line("A wisp catch: +10s → SAFE.", PALETTE.wisp);
  y += 5;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "14px system-ui, sans-serif";
  const controls = [
    "WASD/arrows · Shift sprint · click walk",
    "P pause · R restart · M mute",
  ];
  for (const c of controls) {
    ctx.fillText(c, rect.x + 16, y);
    y += 18;
  }
  if (state.message) {
    y += 3;
    ctx.fillStyle = state.messageColor || PALETTE.text;
    ctx.font = "bold 15px system-ui, sans-serif";
    wrapText(ctx, state.message, rect.x + 16, y, rect.w - 32, 19);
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
  ctx.fillStyle = "rgba(23,16,52,0.58)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#2eff9e";
  ctx.font = "bold 68px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", w / 2, 180);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 23px system-ui, sans-serif";
  ctx.fillText("Explore the fog. Find the key. Dodge the wisp. Reach the light.", w / 2, 222);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText("Every maze is seeded and timed. Portals reroute you — wrong turns cost time.", w / 2, 252);

  drawStarShape(ctx, w / 2 - 548, 300, 15, "#ffd94d");
  drawStarShape(ctx, w / 2 + 548, 300, 15, "#ffd94d");
  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("7 LEVELS · KEYS & DOORS · PORTALS · FLARES · WISPS · A MAP THAT FILLS AS YOU GO", w / 2, 306);
  drawLevelPips(ctx, w / 2 - 78, 336, state.levelIndex);

  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Keyboard: Arrows / WASD · Shift sprint · Mouse: click a corridor to walk there · P pause · R restart", w / 2, h - 60);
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
  ctx.fillStyle = "rgba(23,16,52,0.5)";
  ctx.fillRect(0, 0, w, h);
  const panel = { x: w / 2 - 330, y: 88, w: 660, h: 542 };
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

  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 84px system-ui, sans-serif";
  ctx.fillText(state.finishRating, w / 2, panel.y + 196);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText("RATING", w / 2, panel.y + 222);
  for (let i = 0; i < state.maze.stars.length; i++) {
    drawStarShape(ctx, w / 2 + (i - (state.maze.stars.length - 1) / 2) * 34, panel.y + 242, 13, i < state.starsGot ? "#ffd94d" : "#4b3a85");
  }

  const rows = [
    ["Time", formatTime(state.elapsed)],
    ["Par time", formatTime(state.finishPar || 0)],
    ["Moves", String(state.player.moves)],
    ["Stars", state.starsGot + " / " + state.maze.stars.length],
    ["Wrong turns", String(state.stats.wrongTurns)],
    ["Portals used", String(state.stats.portalsUsed)],
    ["Flares lit", String(state.stats.flaresLit)],
    ["Map explored", state.finishExplored + "%"],
    ["Level score", "+" + state.levelScore],
    ["Total score", String(state.score)],
  ];
  let y = panel.y + 274;
  ctx.font = "19px system-ui, sans-serif";
  for (const [label, value] of rows) {
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, panel.x + 90, y);
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.text;
    ctx.font = "bold 19px system-ui, sans-serif";
    ctx.fillText(value, panel.x + panel.w - 90, y);
    ctx.font = "19px system-ui, sans-serif";
    y += 28;
  }
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);
}
