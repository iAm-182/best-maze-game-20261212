// Campaign progress: the twelve-level strip the HUD, menu and finish screens
// share — three acts of four vaults, cleared vaults amber, the current vault
// ringed green, and an act banner when a whole act falls.

import { ACTS, CAMPAIGN_LEVELS, actForLevel } from "./levels.js";

export function campaignProgressLabel(levelIndex) {
  const act = actForLevel(levelIndex);
  return act.short + " · LEVEL " + (levelIndex + 1) + " OF " + CAMPAIGN_LEVELS;
}

export function actClearedByLevel(levelIndex) {
  const act = actForLevel(levelIndex);
  return levelIndex === act.lastLevel ? act : null;
}

export function campaignComplete(levelIndex) {
  return levelIndex >= CAMPAIGN_LEVELS - 1;
}

// Twelve numbered pips in three act groups. The strip is wide enough to sit
// under the title in the top bar and on the finish panel alike.
export function drawCampaignPips(ctx, x, y, currentIndex, palette) {
  ctx.textAlign = "center";
  let cx = x;
  for (const act of ACTS) {
    for (let i = act.firstLevel; i <= act.lastLevel; i++) {
      ctx.beginPath();
      ctx.arc(cx, y, 9, 0, Math.PI * 2);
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
        ctx.strokeStyle = palette.muted;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = i <= currentIndex ? "#1d1440" : palette.muted;
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.fillText(String(i + 1), cx, y + 3.5);
      cx += 22;
    }
    ctx.fillStyle = palette.muted;
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.fillText(act.short, cx - 44, y + 22);
    cx += 12;
  }
  return cx - x;
}

// The menu campaign map: three act rows of vault nodes, clickable to start
// any vault, so the whole campaign is visible before the first step.
export function drawCampaignMap(ctx, rect, currentIndex, hoveredIndex, palette, roundRect) {
  ctx.fillStyle = palette.panel;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = palette.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = palette.text;
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.fillText("CAMPAIGN MAP — 12 VAULTS, 3 ACTS", rect.x + 18, rect.y + 30);
  ctx.fillStyle = palette.muted;
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("Click a vault to play it. Clear all three acts to reach the Heart of Lumen.", rect.x + 18, rect.y + 50);
  const nodes = campaignMapNodes(rect);
  for (const act of ACTS) {
    const first = nodes[act.firstLevel];
    ctx.fillStyle = palette.muted;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText(act.name.toUpperCase(), rect.x + 18, first.y - 26);
  }
  for (const node of nodes) {
    const hovered = node.index === hoveredIndex;
    ctx.beginPath();
    ctx.arc(node.x, node.y, hovered ? 17 : 15, 0, Math.PI * 2);
    if (node.index < currentIndex) ctx.fillStyle = "#ffb84d";
    else if (node.index === currentIndex) ctx.fillStyle = "#2eff9e";
    else ctx.fillStyle = "#2b3a63";
    ctx.fill();
    ctx.strokeStyle = hovered ? "#ffffff" : palette.panelEdge;
    ctx.lineWidth = hovered ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = node.index <= currentIndex ? "#1d1440" : palette.text;
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(node.index + 1), node.x, node.y + 4.5);
  }
  return nodes;
}

export function campaignMapNodes(rect) {
  const nodes = [];
  const startX = rect.x + 70;
  const gapX = (rect.w - 140) / 3;
  for (const act of ACTS) {
    const rowY = rect.y + 92 + ACTS.indexOf(act) * 52;
    for (let i = act.firstLevel; i <= act.lastLevel; i++) {
      nodes.push({ index: i, x: startX + (i - act.firstLevel) * gapX, y: rowY });
    }
  }
  return nodes;
}

export function campaignNodeAt(rect, x, y) {
  for (const node of campaignMapNodes(rect)) {
    const dx = x - node.x;
    const dy = y - node.y;
    if (dx * dx + dy * dy <= 20 * 20) return node.index;
  }
  return -1;
}
