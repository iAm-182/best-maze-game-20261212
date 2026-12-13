// Heads-up display: the timed, counted run across the top — clock, moves,
// wrong turns, keys, score, the lamp-oil gauge and the twelve-vault campaign
// strip — plus the objective panel and the menu, pause and finish overlays.

import { PALETTE, roundRect, drawStarShape } from "./renderer.js";
import { DEAD_END_WARNING_STEPS } from "./route-tools.js";
import { parTimeSeconds, actForLevel } from "./levels.js";
import { drawCampaignPips, drawCampaignMap, campaignProgressLabel, actClearedByLevel, campaignComplete } from "./campaign.js";
import { OIL_MAX, OIL_LOW } from "./lamp-oil.js";
import { countOpenGates } from "./levers.js";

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
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", rect.x + 16, rect.y + 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(campaignProgressLabel(state.levelIndex) + " · " + state.level.name.toUpperCase(), rect.x + 17, rect.y + 50);
  drawCampaignPips(ctx, rect.x + 330, rect.y + 24, state.levelIndex, PALETTE);

  const lockedDoors = state.maze.doors.filter((d) => !d.open).length;
  const keysNeeded = state.heldKeys.length + lockedDoors;
  drawStat(ctx, rect.x + 660, rect.y + 4, "TIME", formatTime(state.elapsed), "#ffffff");
  drawStat(ctx, rect.x + 778, rect.y + 4, "MOVES", String(state.player.moves), "#ffffff");
  drawStat(ctx, rect.x + 872, rect.y + 4, "WRONG TURNS", String(state.stats.wrongTurns), "#ffb84d");
  drawStat(ctx, rect.x + 1006, rect.y + 4, "STARS", state.starsGot + "/" + state.maze.stars.length, "#ffd94d");
  drawStat(ctx, rect.x + 1086, rect.y + 4, "KEYS", state.heldKeys.length + "/" + keysNeeded, "#ffd94d");
  drawStat(ctx, rect.x + 1158, rect.y + 4, "SCORE", String(state.score), "#2eff9e");
  drawLampOilGauge(ctx, rect.x + 660, rect.y + 70, 530, state.oil);
  if (state.flareTimer > 0) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffcf5c";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText("FLARE " + Math.ceil(state.flareTimer) + "s", rect.x + 330, rect.y + 68);
  }
}

// The lamp-oil gauge: a burning-down bar whose colour warns before the light
// radius steps down, so the cost of every detour is always on screen.
export function drawLampOilGauge(ctx, x, y, w, oil) {
  const pct = Math.round((oil / OIL_MAX) * 100);
  ctx.textAlign = "left";
  ctx.fillStyle = oil <= OIL_LOW ? "#ff8a8a" : PALETTE.muted;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText(oil <= OIL_LOW ? "LAMP OIL LOW — FIND A FLASK" : "LAMP OIL", x, y + 4);
  const barX = x + 212;
  const barW = w - 212;
  ctx.fillStyle = "#171233";
  roundRect(ctx, barX, y - 7, barW, 13, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = oil <= OIL_LOW ? "#ff5a5a" : oil <= 50 ? "#ffb84d" : "#ff9d00";
  if (oil > 0) {
    roundRect(ctx, barX + 2, y - 5, Math.max(8, (barW - 4) * (oil / OIL_MAX)), 9, 4);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText(pct + "%", barX + barW + 8, y + 4);
}

// The twelve-vault campaign strip, kept under its old name for the menu:
// three act groups of numbered pips, cleared vaults amber, the current
// vault green and ringed — campaign depth readable in one glance.
export function drawLevelPips(ctx, x, y, currentIndex) {
  drawCampaignPips(ctx, x, y, currentIndex, PALETTE);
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

  ctx.font = "15px system-ui, sans-serif";
  let y = rect.y + 54;
  const line = (text, color) => {
    ctx.fillStyle = color || PALETTE.text;
    ctx.fillText(text, rect.x + 16, y);
    y += 18;
  };
  const lockedDoors = state.maze.doors.filter((d) => !d.open).length;
  const shutGate = state.maze.gates.find((g) => !g.open);
  if (shutGate) {
    line("Gate " + (shutGate.id + 1) + " bars the way out.", PALETTE.lever);
    line("Pull LEVER " + (shutGate.id + 1) + " to raise it.", PALETTE.muted);
  } else if (lockedDoors > 0 && state.heldKeys.length === 0) {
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
  if (state.maze.gates.length > 0) {
    line("Gates raised: " + countOpenGates(state.maze.gates) + "/" + state.maze.gates.length + " · levers reroute you.", PALETTE.lever);
  }
  if (state.oil <= OIL_LOW) line("Lamp oil " + Math.round(state.oil) + "% — light shrinking!", "#ff8a8a");
  else line("Lamp oil " + Math.round(state.oil) + "% · flasks refill it.", PALETTE.oil);
  line("Stars reward detours: " + state.starsGot + "/" + state.maze.stars.length, PALETTE.star);
  const par = parTimeSeconds(state.level, state.maze.solution.length);
  const pace = state.elapsed <= par ? "on pace for par" : "behind par";
  line("Par " + formatTime(par) + " — " + pace + ".", state.elapsed <= par ? PALETTE.exit : PALETTE.muted);
  if (state.maze.portals.length > 0) line("Violet portals swap your route.", PALETTE.portal);
  if (state.flareTimer > 0) line("Flare lit — fog back " + Math.ceil(state.flareTimer) + "s!", PALETTE.flare);
  else if (state.maze.flares.some((f) => !f.taken)) line("Flares push the fog back.", PALETTE.flare);
  if (state.deadEndSteps >= 0 && state.deadEndSteps <= DEAD_END_WARNING_STEPS) line("Dead end near — amber ✕ warns! (+2s)", "#ffb84d");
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
    y += 2;
    ctx.fillStyle = state.messageColor || PALETTE.text;
    ctx.font = "bold 14px system-ui, sans-serif";
    wrapText(ctx, state.message, rect.x + 16, y, rect.w - 32, 17);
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

export const CAMPAIGN_MAP_RECT = { x: 640 - 370, y: 238, w: 740, h: 246 };

export function drawMenuOverlay(ctx, w, h, buttons, hoveredId, state) {
  ctx.fillStyle = "rgba(23,16,52,0.58)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#2eff9e";
  ctx.font = "bold 62px system-ui, sans-serif";
  ctx.fillText("LUMEN LABYRINTH", w / 2, 128);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("Explore the fog. Pull the lever. Mind the oil. Reach the light.", w / 2, 166);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "17px system-ui, sans-serif";
  ctx.fillText("Every maze is seeded, timed and counted. Wrong turns cost time — and lamp oil.", w / 2, 194);

  drawStarShape(ctx, w / 2 - 560, 216, 13, "#ffd94d");
  drawStarShape(ctx, w / 2 + 560, 216, 13, "#ffd94d");
  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.fillText("12 VAULTS · 3 ACTS · LEVERS & GATES · LAMP OIL · PORTALS · WISPS · A MAP THAT FILLS AS YOU GO", w / 2, 222);

  drawCampaignMap(ctx, CAMPAIGN_MAP_RECT, state.levelIndex, state.hoveredVault, PALETTE, roundRect);

  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("Keyboard: Arrows / WASD · Shift sprint · Mouse: click a corridor to walk there · P pause · R restart", w / 2, h - 34);
  if (state.bestScore > 0) {
    ctx.fillStyle = PALETTE.star;
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText("Best score this session: " + state.bestScore, w / 2, h - 62);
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
  const panel = { x: w / 2 - 330, y: 64, w: 660, h: 584 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.exit;
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText(campaignComplete(state.levelIndex) ? "CAMPAIGN COMPLETE!" : "YOU ESCAPED!", w / 2, panel.y + 70);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "19px system-ui, sans-serif";
  const clearedAct = actClearedByLevel(state.levelIndex);
  ctx.fillText(
    clearedAct
      ? clearedAct.name + " cleared — vault " + (state.levelIndex + 1) + " of 12"
      : actForLevel(state.levelIndex).name + " · vault " + (state.levelIndex + 1) + " of 12 cleared",
    w / 2,
    panel.y + 104
  );
  drawCampaignPips(ctx, w / 2 - 150, panel.y + 126, state.levelIndex, PALETTE);

  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 72px system-ui, sans-serif";
  ctx.fillText(state.finishRating, w / 2, panel.y + 208);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("RATING", w / 2, panel.y + 230);
  for (let i = 0; i < state.maze.stars.length; i++) {
    drawStarShape(ctx, w / 2 + (i - (state.maze.stars.length - 1) / 2) * 30, panel.y + 248, 12, i < state.starsGot ? "#ffd94d" : "#4b3a85");
  }

  const rows = [
    ["Time", formatTime(state.elapsed)],
    ["Par time", formatTime(state.finishPar || 0)],
    ["Moves", String(state.player.moves)],
    ["Stars", state.starsGot + " / " + state.maze.stars.length],
    ["Wrong turns", String(state.stats.wrongTurns)],
    ["Gates raised", countOpenGates(state.maze.gates) + " / " + state.maze.gates.length],
    ["Lamp oil left", Math.round(state.oil) + "%"],
    ["Portals used", String(state.stats.portalsUsed)],
    ["Map explored", state.finishExplored + "%"],
    ["Level score", "+" + state.levelScore],
    ["Total score", String(state.score)],
  ];
  let y = panel.y + 280;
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
    y += 25;
  }
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hoveredId === b.id, b.primary);
}
