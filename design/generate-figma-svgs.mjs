import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const C = {
  canvas: "#F9FAFB",
  panel: "#FFFFFF",
  navy: "#15243B",
  muted: "#5F6368",
  gold: "#D4AF37",
  goldText: "#6B5C17",
  goldTint: "#FBF7E8",
  border: "#E5E7EB",
  success: "#047857",
  successBg: "#D1FAE5",
  warning: "#B45309",
  warningBg: "#FEF3C7",
  error: "#B91C1C",
  errorBg: "#FEE2E2",
  info: "#1D4ED8",
  infoBg: "#DBEAFE",
};

const TONE = {
  success: [C.successBg, C.success],
  warning: [C.warningBg, C.warning],
  error: [C.errorBg, C.error],
  info: [C.infoBg, C.info],
  neutral: [C.canvas, C.muted],
};

const DAILY = ["Dashboard", "Shipments", "Containers", "Dispatches", "Invoices", "Customers"];
const GROUPS = [
  { label: "Finance", items: ["Finance", "Office Expenses", "Banking", "Company Ledgers", "Ledger Transfers", "Price Comparison"] },
  { label: "Documents", items: ["Documents", "MCP Server", "AI Logs", "Call Agent"] },
  { label: "More", items: ["Company Getpasses", "Operations Board", "Transits", "Track Shipments", "Tracking Diagnostics", "Partner Portals", "My Profile", "Analytics", "Users"] },
];
const CUSTOMER_NAV = ["My shipments", "My invoices", "Tracking", "Profile"];

function navModel(active, role) {
  if (role === "customer") return { daily: CUSTOMER_NAV, groups: [] };
  return {
    daily: DAILY,
    groups: GROUPS.map((group) => ({ ...group, open: group.items.includes(active) })),
  };
}

const W = 1440;
const SIDE = 220;

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textWidth(value, size, weight) {
  const factor = weight >= 600 ? 0.58 : 0.54;
  return String(value).length * size * factor;
}

class Pen {
  constructor() {
    this.parts = [];
    this.bottom = 0;
  }
  mark(y) {
    this.bottom = Math.max(this.bottom, y);
  }
  rect(x, y, w, h, fill, radius = 0, stroke = null) {
    const rx = radius ? ` rx="${radius}"` : "";
    const sw = stroke ? ` stroke="${stroke}" stroke-width="1"` : "";
    this.parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx}${sw}/>`);
    this.mark(y + h);
  }
  text(x, y, value, { size = 13, weight = 400, fill = C.navy, anchor = "start" } = {}) {
    this.parts.push(
      `<text x="${x}" y="${y}" fill="${fill}" font-family="Inter, sans-serif" font-size="${size}" font-weight="${weight}" dominant-baseline="central" text-anchor="${anchor}">${esc(value)}</text>`,
    );
    this.mark(y + size / 2);
  }
  pill(x, y, label, tone) {
    const [bg, fg] = TONE[tone] || TONE.neutral;
    const w = Math.ceil(textWidth(label, 11, 500) + 16);
    const h = 20;
    this.rect(x, y, w, h, bg, 10);
    this.text(x + w / 2, y + h / 2, label, { size: 11, weight: 500, fill: fg, anchor: "middle" });
    return w;
  }
  button(x, y, label, primary) {
    const w = Math.ceil(textWidth(label, 13, 500) + 24);
    const h = 32;
    this.rect(x, y, w, h, primary ? C.gold : C.panel, 8, primary ? null : C.border);
    this.text(x + w / 2, y + h / 2, label, {
      size: 13,
      weight: 500,
      fill: C.navy,
      anchor: "middle",
    });
    return w;
  }
  chip(x, y, label, active) {
    const w = Math.ceil(textWidth(label, 12, 500) + 18);
    this.rect(x, y, w, 24, active ? C.goldTint : C.panel, 12, active ? null : C.border);
    this.text(x + w / 2, y + 12, label, { size: 12, weight: 500, fill: active ? C.goldText : C.muted, anchor: "middle" });
    return w;
  }
}

function measureNav(active, role) {
  const model = navModel(active, role);
  let y = 112;
  y += model.daily.length * 30 + 8;
  for (const group of model.groups) {
    y += 30;
    if (group.open) y += group.items.length * 30;
    y += 6;
  }
  return y + 36;
}

function drawItem(p, name, y, active) {
  const on = name === active;
  if (on) p.rect(8, y, SIDE - 16, 28, C.goldTint, 6);
  p.text(18, y + 14, name, { size: 13, weight: on ? 600 : 500, fill: on ? C.goldText : C.muted });
}

function sidebar(active, height, role) {
  const p = new Pen();
  const model = navModel(active, role);
  p.rect(0, 0, SIDE, height, C.panel, 0, null);
  p.parts.push(`<line x1="${SIDE - 0.5}" y1="0" x2="${SIDE - 0.5}" y2="${height}" stroke="${C.border}"/>`);
  p.text(16, 26, "Jacxi", { size: 18, weight: 600, fill: C.goldText });
  p.text(16, 44, "Shipping operations", { size: 11, weight: 500, fill: C.muted });
  p.rect(12, 60, SIDE - 24, 28, C.canvas, 6, C.border);
  p.text(22, 74, "Search to open a page", { size: 12, fill: C.muted });
  let y = 100;
  for (const name of model.daily) {
    drawItem(p, name, y, active);
    y += 30;
  }
  y += 8;
  for (const group of model.groups) {
    p.text(16, y + 14, group.open ? `${group.label}` : `${group.label}`, { size: 12, weight: 600, fill: C.navy });
    p.text(SIDE - 18, y + 14, group.open ? "–" : "+", { size: 14, weight: 600, fill: C.muted, anchor: "middle" });
    y += 30;
    if (group.open) {
      for (const name of group.items) {
        drawItem(p, name, y, active);
        y += 30;
      }
    }
    y += 6;
  }
  p.text(16, height - 22, "Sign out", { size: 12, weight: 500, fill: C.muted });
  return p.parts.join("");
}

function topbar(p, spec) {
  p.rect(SIDE, 0, W - SIDE, 56, C.panel);
  p.parts.push(`<line x1="${SIDE}" y1="56.5" x2="${W}" y2="56.5" stroke="${C.border}"/>`);
  p.rect(SIDE + 20, 12, 760, 32, C.canvas, 8, C.border);
  p.text(SIDE + 34, 28, "Search shipments, invoices, VINs", { size: 13, fill: C.muted });
  p.rect(W - 156, 12, 32, 32, C.goldTint, 16);
  p.text(W - 140, 28, "A", { size: 13, weight: 600, fill: C.goldText, anchor: "middle" });
  const who = spec.role === "customer" ? ["Northline", "Customer"] : ["Admin", "Operations"];
  p.text(W - 116, 22, who[0], { size: 13, weight: 600 });
  p.text(W - 116, 38, who[1], { size: 11, weight: 500, fill: C.muted });
}

function pageHeader(p, spec, y) {
  p.text(SIDE + 20, y, spec.crumb, { size: 11, weight: 500, fill: C.muted });
  p.text(SIDE + 20, y + 26, spec.title, { size: 22, weight: 600 });
  if (spec.purpose) p.text(SIDE + 20, y + 48, spec.purpose, { size: 13, fill: C.muted });
  let right = W - 20;
  if (spec.badge) {
    const width = Math.ceil(textWidth(spec.badge[1], 11, 500) + 16);
    right -= width;
    p.pill(right, y + 12, spec.badge[1], spec.badge[0]);
    right -= 8;
  }
  if (spec.action) {
    const width = Math.ceil(textWidth(spec.action, 13, 500) + 24);
    right -= width;
    p.button(right, y + 8, spec.action, true);
    right -= 8;
  }
  if (spec.secondary) {
    const width = Math.ceil(textWidth(spec.secondary, 13, 500) + 24);
    right -= width;
    p.button(right, y + 8, spec.secondary, false);
  }
  return y + (spec.purpose ? 72 : 52);
}

function stats(p, items, y) {
  const gap = 12;
  const inner = W - SIDE - 40;
  const cardW = (inner - gap * (items.length - 1)) / items.length;
  items.forEach(([label, value], index) => {
    const x = SIDE + 20 + index * (cardW + gap);
    p.rect(x, y, cardW, 64, C.panel, 8, C.border);
    p.text(x + 14, y + 20, label, { size: 12, weight: 500, fill: C.muted });
    p.text(x + 14, y + 42, value, { size: 20, weight: 600 });
  });
  return y + 76;
}

function isMoneyColumn(column) {
  return /amount|balance|rate|current|paid|price|total|1-30|31-60|60\+/i.test(column);
}

function table(p, columns, rows, y, options = {}) {
  const x = SIDE + 20;
  const width = (options.width || (W - SIDE - 40));
  const compact = options.compact;
  const rowH = compact ? 28 : 36;
  const headH = compact ? 26 : 32;
  const showCheck = Boolean(options.selected);
  const height = headH + rows.length * rowH;
  p.rect(x, y, width, height, C.panel, 8, C.border);
  p.rect(x + 1, y + 1, width - 2, headH - 1, C.canvas, 7);
  const checkW = showCheck ? 28 : 0;
  const colW = (width - 28 - checkW) / columns.length;
  if (showCheck) p.rect(x + 12, y + (headH - 14) / 2, 14, 14, C.panel, 3, C.border);
  columns.forEach((column, index) => {
    const money = isMoneyColumn(column);
    const cx = x + 14 + checkW + index * colW;
    p.text(money ? cx + colW - 12 : cx, y + headH / 2, column, {
      size: 11,
      weight: 600,
      fill: C.muted,
      anchor: money ? "end" : "start",
    });
  });
  rows.forEach((row, rowIndex) => {
    const ry = y + headH + rowIndex * rowH;
    if (rowIndex > 0) {
      p.parts.push(`<line x1="${x}" y1="${ry}" x2="${x + width}" y2="${ry}" stroke="${C.border}"/>`);
    }
    if (showCheck) {
      const on = options.selected.includes(rowIndex);
      p.rect(x + 12, ry + (rowH - 14) / 2, 14, 14, on ? C.goldTint : C.panel, 3, on ? C.gold : C.border);
    }
    if (options.loading) {
      columns.forEach((_, index) => {
        const barW = Math.max(48, colW * 0.55);
        p.rect(x + 14 + checkW + index * colW, ry + (rowH - 8) / 2, barW, 8, C.border, 4);
      });
      return;
    }
    row.forEach((cell, index) => {
      const money = isMoneyColumn(columns[index]);
      const cx = x + 14 + checkW + index * colW;
      const mid = ry + rowH / 2;
      if (typeof cell === "string" && cell.includes("|")) {
        const [tone, label] = cell.split("|");
        const pillW = Math.ceil(textWidth(label, 11, 500) + 16);
        p.pill(money ? cx + colW - 12 - pillW : cx, mid - 10, label, tone);
      } else {
        p.text(money ? cx + colW - 12 : cx, mid, cell, { size: compact ? 12 : 13, weight: money ? 600 : 400, anchor: money ? "end" : "start" });
      }
    });
  });
  return y + height + 16;
}

function card(p, x, y, w, h) {
  p.rect(x, y, w, h, C.panel, 8, C.border);
}

function queue(p, items, y) {
  const x = SIDE + 20;
  const width = W - SIDE - 40;
  const rowH = 58;
  const height = 48 + items.length * rowH;
  card(p, x, y, width, height);
  p.text(x + 16, y + 24, "Needs attention", { size: 16, weight: 600 });
  items.forEach((item, index) => {
    const ry = y + 48 + index * rowH;
    if (index > 0) p.parts.push(`<line x1="${x}" y1="${ry}" x2="${x + width}" y2="${ry}" stroke="${C.border}"/>`);
    p.text(x + 16, ry + 20, item[0], { size: 14, weight: 600 });
    p.text(x + 16, ry + 40, item[1], { size: 12, fill: C.muted });
    const linkW = Math.ceil(textWidth(item[5], 12, 600));
    const pillW = Math.ceil(textWidth(item[4], 11, 500) + 16);
    p.text(x + width - 16, ry + 28, item[5], { size: 12, weight: 600, fill: C.goldText, anchor: "end" });
    p.pill(x + width - 28 - linkW - pillW, ry + 18, item[4], item[3]);
    p.text(x + width - 40 - linkW - pillW, ry + 28, item[2], { size: 12, weight: 600, fill: C.muted, anchor: "end" });
  });
  return y + height + 16;
}

function home(p, spec, y) {
  y = stats(p, spec.stats, y);
  const gap = 12;
  const inner = W - SIDE - 40;
  const leftW = Math.round(inner * 0.58);
  const rightW = inner - leftW - gap;
  const leftX = SIDE + 20;
  const rightX = leftX + leftW + gap;
  card(p, leftX, y, leftW, 220);
  p.text(leftX + 16, y + 24, spec.chartTitle, { size: 16, weight: 600 });
  p.text(leftX + 16, y + 46, spec.chartDesc, { size: 12, fill: C.muted });
  const heights = [48, 72, 60, 110, 84, 96];
  const labels = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  labels.forEach((label, index) => {
    const bx = leftX + 28 + index * 52;
    const bh = heights[index];
    p.rect(bx, y + 176 - bh, 24, bh, C.gold, 4);
    p.text(bx + 12, y + 196, label, { size: 11, weight: 500, fill: C.muted, anchor: "middle" });
  });
  card(p, rightX, y, rightW, 220);
  p.text(rightX + 16, y + 24, spec.sideTitle, { size: 16, weight: 600 });
  spec.lines.forEach((line, index) => {
    const ly = y + 58 + index * 48;
    p.text(rightX + 16, ly, line[0], { size: 13, weight: 600 });
    p.text(rightX + 16, ly + 18, line[1], { size: 12, fill: C.muted });
    p.pill(rightX + rightW - 16 - Math.ceil(textWidth(line[3], 11, 500) + 16), ly - 8, line[3], line[2]);
  });
  return y + 236;
}

function list(p, spec, y) {
  if (spec.stats) y = stats(p, spec.stats, y);
  if (spec.empty) {
    const x = SIDE + 20;
    const width = W - SIDE - 40;
    card(p, x, y, width, 160);
    p.text(x + width / 2, y + 58, spec.emptyTitle || "Nothing to show", { size: 16, weight: 600, anchor: "middle" });
    p.text(x + width / 2, y + 84, spec.emptyBody || "Try another filter.", { size: 13, fill: C.muted, anchor: "middle" });
    const label = spec.emptyAction || "Clear filters";
    const bw = Math.ceil(textWidth(label, 13, 500) + 24);
    p.button(x + (width - bw) / 2, y + 104, label, true);
    return y + 176;
  }
  if (spec.search) {
    p.rect(SIDE + 20, y, 360, 32, C.panel, 8, C.border);
    p.text(SIDE + 34, y + 16, spec.search, { size: 13, fill: C.muted });
    let x = SIDE + 392;
    for (const pill of spec.pills || []) {
      const active = Array.isArray(pill) ? pill[1] : false;
      const label = Array.isArray(pill) ? pill[0] : pill;
      x += (Array.isArray(pill) ? p.chip(x, y + 4, label, active) : p.pill(x, y + 6, label, "neutral")) + 8;
    }
    y += 44;
  }
  if (spec.selected) {
    const x = SIDE + 20;
    const width = spec.peek ? W - SIDE - 40 - 312 : W - SIDE - 40;
    p.rect(x, y, width, 40, C.goldTint, 8);
    p.text(x + 14, y + 20, `${spec.selected.length} selected`, { size: 13, weight: 600 });
    let bx = x + width - 14;
    for (const label of ["Clear", "Change status", "Export"]) {
      const bw = Math.ceil(textWidth(label, 13, 500) + 24);
      bx -= bw;
      p.button(bx, y + 4, label, label === "Export");
      bx -= 8;
    }
    y += 52;
  }
  const tableWidth = spec.peek ? W - SIDE - 40 - 312 : W - SIDE - 40;
  const next = table(p, spec.columns, spec.loading ? Array.from({ length: 6 }, () => []) : spec.rows, y, {
    width: tableWidth,
    compact: spec.compact,
    selected: spec.selected,
    loading: spec.loading,
  });
  if (spec.peek) {
    const px = SIDE + 20 + tableWidth + 12;
    const ph = Math.max(next - y - 16, 96 + spec.peek.rows.length * 28 + 56);
    card(p, px, y, 300, ph);
    p.text(px + 16, y + 24, "Quick peek", { size: 12, weight: 600, fill: C.muted });
    p.text(px + 16, y + 50, spec.peek.title, { size: 16, weight: 600 });
    spec.peek.rows.forEach(([label, value], index) => {
      const ry = y + 84 + index * 28;
      p.text(px + 16, ry, label, { size: 12, fill: C.muted });
      p.text(px + 284, ry, value, { size: 13, weight: 600, anchor: "end" });
    });
    p.button(px + 16, y + ph - 48, "Open shipment", true);
    if (spec.also) return alsoTable(p, spec.also, y + ph + 16);
    return y + ph + 16;
  }
  if (spec.also) return alsoTable(p, spec.also, next);
  return next;
}

function alsoTable(p, block, y) {
  p.text(SIDE + 20, y + 8, block.title, { size: 16, weight: 600 });
  return table(p, block.columns, block.rows, y + 28);
}

function form(p, spec, y) {
  const x = SIDE + 20;
  const width = W - SIDE - 40;
  const rows = Math.ceil(spec.fields.length / 2);
  const height = 64 + rows * 62 + 56;
  card(p, x, y, width, height);
  p.text(x + 16, y + 24, spec.panel, { size: 16, weight: 600 });
  if (spec.panelDesc) p.text(x + 16, y + 46, spec.panelDesc, { size: 12, fill: C.muted });
  const start = spec.panelDesc ? y + 68 : y + 52;
  spec.fields.forEach(([label, value], index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const fx = x + 16 + col * ((width - 44) / 2 + 12);
    const fy = start + row * 62;
    const fw = (width - 44) / 2;
    p.text(fx, fy, label, { size: 12, weight: 500, fill: C.muted });
    p.rect(fx, fy + 12, fw, 32, C.canvas, 8, C.border);
    p.text(fx + 12, fy + 28, value, { size: 13 });
  });
  const submit = spec.submit || "Save";
  const submitW = Math.ceil(textWidth(submit, 13, 500) + 24);
  p.button(x + width - 16 - submitW, y + height - 48, submit, true);
  p.button(x + width - 28 - submitW - Math.ceil(textWidth("Cancel", 13, 500) + 24), y + height - 48, "Cancel", false);
  return y + height + 16;
}

function detail(p, spec, y) {
  if (spec.stats) y = stats(p, spec.stats, y);
  const gap = 12;
  const inner = W - SIDE - 40;
  const leftW = Math.round(inner * 0.5);
  const rightW = inner - leftW - gap;
  const rows = Math.max(spec.facts.length, spec.activity.length);
  const height = 48 + rows * 28;
  card(p, SIDE + 20, y, leftW, height);
  p.text(SIDE + 36, y + 24, spec.factsTitle, { size: 16, weight: 600 });
  spec.facts.forEach(([label, value], index) => {
    const fy = y + 52 + index * 28;
    p.text(SIDE + 36, fy, label, { size: 13, fill: C.muted });
    p.text(SIDE + 20 + leftW - 16, fy, value, { size: 13, weight: 600, anchor: "end" });
  });
  const rx = SIDE + 20 + leftW + gap;
  card(p, rx, y, rightW, height);
  p.text(rx + 16, y + 24, spec.activityTitle, { size: 16, weight: 600 });
  spec.activity.forEach((line, index) => {
    p.text(rx + 16, y + 52 + index * 28, line, { size: 13 });
  });
  return y + height + 16;
}

function board(p, spec, y) {
  const gap = 12;
  const inner = W - SIDE - 40;
  const colW = (inner - gap * (spec.columns.length - 1)) / spec.columns.length;
  let bottom = y;
  spec.columns.forEach((column, index) => {
    const x = SIDE + 20 + index * (colW + gap);
    const height = 48 + column.cards.length * 78;
    p.rect(x, y, colW, height, C.canvas, 8, C.border);
    p.text(x + 14, y + 24, column.name, { size: 14, weight: 600 });
    column.cards.forEach((cardItem, cardIndex) => {
      const cy = y + 44 + cardIndex * 78;
      p.rect(x + 10, cy, colW - 20, 68, C.panel, 8, C.border);
      const pillW = Math.ceil(textWidth(cardItem[3], 11, 500) + 16);
      p.pill(x + colW - 28 - pillW, cy + 12, cardItem[3], cardItem[2]);
      p.text(x + 22, cy + 22, cardItem[0], { size: 13, weight: 600 });
      p.text(x + 22, cy + 44, cardItem[1], { size: 12, fill: C.muted });
    });
    bottom = Math.max(bottom, y + height);
  });
  return bottom + 16;
}

function settings(p, spec, y) {
  const x = SIDE + 20;
  const width = W - SIDE - 40;
  for (const block of spec.panels) {
    const height = 52 + (block.desc ? 20 : 0) + block.rows.length * 32;
    card(p, x, y, width, height);
    p.text(x + 16, y + 24, block.title, { size: 16, weight: 600 });
    let rowY = y + 52;
    if (block.desc) {
      p.text(x + 16, y + 46, block.desc, { size: 12, fill: C.muted });
      rowY = y + 70;
    }
    block.rows.forEach(([label, value]) => {
      p.text(x + 16, rowY, label, { size: 13, fill: C.muted });
      if (String(value).includes("|")) {
        const [tone, pill] = value.split("|");
        const pillW = Math.ceil(textWidth(pill, 11, 500) + 16);
        p.pill(x + width - 16 - pillW, rowY - 10, pill, tone);
      } else {
        p.text(x + width - 16, rowY, value, { size: 13, weight: 600, anchor: "end" });
      }
      rowY += 32;
    });
    y += height + 12;
  }
  return y;
}

function render(spec) {
  const p = new Pen();
  topbar(p, spec);
  let y = pageHeader(p, spec, 80);
  if (spec.k === "queue") y = queue(p, spec.queue, y);
  else if (spec.k === "home") y = home(p, spec, y);
  else if (spec.k === "list") y = list(p, spec, y);
  else if (spec.k === "form") y = form(p, spec, y);
  else if (spec.k === "detail") y = detail(p, spec, y);
  else if (spec.k === "board") y = board(p, spec, y);
  else if (spec.k === "settings" || spec.k === "track") {
    if (spec.k === "track") {
      const search = {
        k: "form",
        panel: "Track shipment",
        panelDesc: "Enter a container number or VIN",
        submit: "Track",
        fields: [["Tracking number", "MSCU7239411"]],
      };
      y = form(p, search, y);
    }
    y = settings(p, spec, y);
  }
  const navHeight = measureNav(spec.nav, spec.role);
  const height = Math.max(Math.ceil(p.bottom + 28), navHeight);
  const body = p.parts.join("\n");
  const side = sidebar(spec.nav, height, spec.role);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" fill="none">
  <title>${esc(spec.title)} ${esc(spec.route)}</title>
  <rect width="${W}" height="${height}" fill="${C.canvas}"/>
  ${side}
  ${body}
</svg>
`;
}

const screens = [
  { file: "01-dashboard", k: "queue", title: "Dashboard", route: "/dashboard", nav: "Dashboard", crumb: "Overview", purpose: "Work that is stuck, late, or at risk. Volume charts live on Analytics.", action: "New shipment", queue: [["Dispatch DSP-1042", "Stuck at the port", "7 days", "warning", "Watch", "Open dispatch"], ["Container MSCU7239411", "Demurrage after arrival", "3 days", "error", "Urgent", "Open container"], ["2022 Honda Accord", "Released, waiting on a transit", "5 days", "info", "Waiting", "Open shipment"], ["Invoice INV-1041", "Harbor Motors is past due", "6 days", "error", "Overdue", "Open invoice"]] },
  { file: "01b-customer-dashboard", k: "list", role: "customer", title: "Your shipments", route: "/dashboard", nav: "My shipments", crumb: "Home", purpose: "Shipments and invoices for this customer. Dispatches, ledgers, and MCP stay on the admin view.", columns: ["Vehicle", "Status", "Balance"], rows: [["2022 Honda Accord", "info|In transit", "$640"], ["2019 Toyota Camry", "success|Released", "$0"]], also: { title: "Open invoices", columns: ["Invoice", "Due", "Balance"], rows: [["INV-1044", "Dec 18", "$1,850"]] } },
  { file: "02-shipments", k: "list", title: "Shipments", route: "/dashboard/shipments", nav: "Shipments", crumb: "Dashboard / Shipments", purpose: "Saved filters stay on this list. Open a row in the peek instead of leaving the page.", action: "New shipment", secondary: "Export", stats: [["Total", "128"], ["At port", "22"], ["In transit", "46"], ["Released", "18"]], search: "Search VIN, customer, container", pills: [["At port", true], ["Released this week", false], ["Has balance", false]], columns: ["VIN", "Vehicle", "Customer", "Balance", "Status"], rows: [["1HGCM82633A004352", "2022 Honda Accord", "Northline Auto", "$640", "info|In transit"], ["4T1B11HK5KU123456", "2019 Toyota Camry", "Harbor Motors", "$0", "success|Released"], ["WBAJE5C50KWW12345", "2020 BMW 330i", "Metro Fleet", "$1,150", "warning|At port"]], peek: { title: "2022 Honda Accord", rows: [["VIN", "1HGCM82633A004352"], ["Customer", "Northline Auto"], ["Container", "MSCU7239411"], ["Balance", "$640"], ["Status", "In transit"]] } },
  { file: "02b-shipments-empty", k: "list", title: "Shipments", route: "/dashboard/shipments", nav: "Shipments", crumb: "Dashboard / Shipments", purpose: "Empty state for a saved filter that matches nothing.", search: "Search VIN, customer, container", pills: [["Demurrage", true]], empty: true, emptyTitle: "No shipments at demurrage", emptyBody: "This saved filter has no matching vehicles.", emptyAction: "Clear filters" },
  { file: "02c-shipments-loading", k: "list", title: "Shipments", route: "/dashboard/shipments", nav: "Shipments", crumb: "Dashboard / Shipments", purpose: "Loading state while the list is fetched.", columns: ["VIN", "Vehicle", "Customer", "Balance", "Status"], loading: true },
  { file: "02d-shipments-selected", k: "list", title: "Shipments", route: "/dashboard/shipments", nav: "Shipments", crumb: "Dashboard / Shipments", purpose: "Bulk actions appear after rows are selected.", columns: ["VIN", "Vehicle", "Customer", "Balance", "Status"], rows: [["1HGCM82633A004352", "2022 Honda Accord", "Northline Auto", "$640", "info|In transit"], ["4T1B11HK5KU123456", "2019 Toyota Camry", "Harbor Motors", "$0", "success|Released"], ["WBAJE5C50KWW12345", "2020 BMW 330i", "Metro Fleet", "$1,150", "warning|At port"]], selected: [0, 2] },
  { file: "02e-shipments-compact", k: "list", title: "Shipments", route: "/dashboard/shipments", nav: "Shipments", crumb: "Dashboard / Shipments", purpose: "Compact density. Same columns, shorter rows.", action: "New shipment", columns: ["VIN", "Vehicle", "Customer", "Balance", "Status"], rows: [["1HGCM82633A004352", "2022 Honda Accord", "Northline Auto", "$640", "info|In transit"], ["4T1B11HK5KU123456", "2019 Toyota Camry", "Harbor Motors", "$0", "success|Released"], ["WBAJE5C50KWW12345", "2020 BMW 330i", "Metro Fleet", "$1,150", "warning|At port"], ["5YJSA1E26MF123456", "2021 Tesla Model S", "Harbor Motors", "$2,400", "info|In transit"]], compact: true },
  { file: "03-shipment-new", k: "form", title: "Create New Shipment", route: "/dashboard/shipments/new", nav: "Shipments", crumb: "Dashboard / Shipments / New", panel: "Vehicle information", panelDesc: "Enter the vehicle, customer, and pricing.", submit: "Create shipment", fields: [["Year", "2024"], ["Make", "Toyota"], ["Model", "RAV4"], ["VIN", "2T3P1RFV8RW123456"], ["Customer", "Northline Auto"], ["Price", "$1,850"], ["Status", "Booked"], ["Container", "Unassigned"]] },
  { file: "04-shipment-detail", k: "detail", title: "2022 Honda Accord", route: "/dashboard/shipments/[id]", nav: "Shipments", crumb: "Dashboard / Shipments / 1HGCM82633A004352", badge: ["info", "In transit"], secondary: "Edit", action: "Download receipt", stats: [["Balance", "$640"], ["Photos", "8"], ["Container", "MSCU7239411"], ["Invoices", "1"]], factsTitle: "Shipment", facts: [["VIN", "1HGCM82633A004352"], ["Customer", "Northline Auto"], ["Origin", "Savannah"], ["Destination", "Poti"], ["Status", "In transit"]], activityTitle: "Timeline", activity: ["Loaded at origin", "Vessel departed", "Next port: Poti"] },
  { file: "05-shipment-edit", k: "form", title: "Edit Shipment", route: "/dashboard/shipments/[id]/edit", nav: "Shipments", crumb: "Dashboard / Shipments / Edit", panel: "Vehicle and assignment", submit: "Save changes", fields: [["Year", "2022"], ["Make", "Honda"], ["Model", "Accord"], ["VIN", "1HGCM82633A004352"], ["Customer", "Northline Auto"], ["Status", "In transit"], ["Container", "MSCU7239411"], ["Notes", "Keys in office safe"]] },
  { file: "06-company-getpasses", k: "list", title: "Company Getpasses", route: "/dashboard/company-getpasses", nav: "Company Getpasses", crumb: "Dashboard / Company Getpasses", action: "New getpass", stats: [["Active", "6"], ["Expiring today", "2"], ["Used", "14"], ["Revoked", "1"]], columns: ["Pass", "Company", "Driver", "Status"], rows: [["GP-2041", "Horizon Auto", "Yard gate A", "success|Active"], ["GP-2038", "Northline Auto", "Yard gate B", "warning|Expiring"], ["GP-1990", "Metro Fleet", "Used at 08:14", "neutral|Used"]] },
  { file: "07-containers", k: "list", title: "Containers", route: "/dashboard/containers", nav: "Containers", crumb: "Dashboard / Containers", action: "New container", secondary: "Ocean map", stats: [["Total", "34"], ["In transit", "11"], ["Arrived", "9"], ["Demurrage risk", "3"]], columns: ["Container", "Line", "Destination", "Status"], rows: [["MSCU7239411", "MSC", "Poti", "info|In transit"], ["TCLU8821904", "Textainer", "Batumi", "success|Arrived"], ["CMAU4412908", "CMA CGM", "Poti", "error|Demurrage"]] },
  { file: "08-container-new", k: "form", title: "New Container", route: "/dashboard/containers/new", nav: "Containers", crumb: "Dashboard / Containers / New", panel: "Container", submit: "Create container", fields: [["Container number", "MSCU7239411"], ["Shipping line", "MSC"], ["Destination port", "Poti"], ["ETD", "Dec 12, 2026"], ["ETA", "Jan 8, 2027"], ["Capacity", "4 vehicles"]] },
  { file: "09-container-detail", k: "detail", title: "MSCU7239411", route: "/dashboard/containers/[id]", nav: "Containers", crumb: "Dashboard / Containers / MSCU7239411", badge: ["info", "In transit"], action: "Add item", secondary: "Load planner", stats: [["Units", "3"], ["Capacity", "75%"], ["Destination", "Poti"], ["ETA", "Jan 8"]], factsTitle: "Voyage", facts: [["Line", "MSC"], ["Origin", "Savannah"], ["Destination", "Poti"], ["ETD", "Dec 12, 2026"], ["ETA", "Jan 8, 2027"]], activityTitle: "Manifest", activity: ["2022 Honda Accord", "2019 Toyota Camry", "2020 BMW 330i"] },
  { file: "10-container-item-new", k: "form", title: "Add Container Item", route: "/dashboard/containers/[id]/items/new", nav: "Containers", crumb: "Dashboard / Containers / New item", panel: "Assign a shipment", submit: "Add to container", fields: [["Shipment", "1HGCM82633A004352"], ["Vehicle", "2022 Honda Accord"], ["Position", "Slot 2"], ["Weight", "1,450 kg"]] },
  { file: "11-dispatches", k: "list", title: "Dispatches", route: "/dashboard/dispatches", nav: "Dispatches", crumb: "Dashboard / Dispatches", action: "New dispatch", stats: [["Total", "41"], ["Active", "9"], ["Completed", "28"], ["Assigned units", "63"]], columns: ["Reference", "Driver", "Units", "Status"], rows: [["DSP-1042", "Yard truck 4", "3", "warning|At port"], ["DSP-1038", "Yard truck 1", "2", "info|Dispatched"], ["DSP-0991", "Carrier pickup", "4", "success|Completed"]] },
  { file: "12-dispatch-detail", k: "detail", title: "DSP-1042", route: "/dashboard/dispatches/[id]", nav: "Dispatches", crumb: "Dashboard / Dispatches / DSP-1042", badge: ["warning", "Arrived at port"], action: "Add event", secondary: "Edit", stats: [["Status", "At port"], ["Shipments", "3"], ["Events", "5"], ["Expenses", "$420"]], factsTitle: "Dispatch", facts: [["Reference", "DSP-1042"], ["Driver", "Yard truck 4"], ["Origin", "Savannah yard"], ["Destination", "Garden City terminal"]], activityTitle: "Events", activity: ["Dispatched from yard", "Arrived at port", "Waiting for gate"] },
  { file: "13-operations", k: "board", title: "Operations Board", route: "/dashboard/operations", nav: "Operations Board", crumb: "Dashboard / Operations", columns: [{ name: "Pending", cards: [["DSP-1048", "2 units unassigned", "neutral", "Pending"], ["TR-228", "Awaiting driver", "warning", "Hold"]] }, { name: "Dispatched", cards: [["DSP-1038", "En route to terminal", "info", "Live"], ["GP-2041", "Gate pass active", "success", "Open"]] }, { name: "At port", cards: [["MSCU7239411", "Cutoff tonight", "error", "Urgent"], ["DSP-1042", "Waiting for gate", "warning", "Watch"]] }, { name: "Completed", cards: [["DSP-0991", "Delivered to terminal", "success", "Done"], ["TR-214", "Closed yesterday", "neutral", "Closed"]] }] },
  { file: "14-transits", k: "list", title: "Transits", route: "/dashboard/transits", nav: "Transits", crumb: "Dashboard / Transits", action: "New transit", stats: [["Open", "8"], ["On the road", "5"], ["Delivered", "19"], ["Delayed", "1"]], columns: ["Reference", "Lane", "Units", "Status"], rows: [["TR-220", "Savannah to Poti", "2", "info|On water"], ["TR-218", "Yard to terminal", "1", "warning|Delayed"], ["TR-214", "Terminal to lot", "3", "success|Delivered"]] },
  { file: "15-transit-detail", k: "detail", title: "TR-220", route: "/dashboard/transits/[id]", nav: "Transits", crumb: "Dashboard / Transits / TR-220", badge: ["info", "On water"], action: "Add event", stats: [["Units", "2"], ["Mode", "Ocean"], ["ETA", "Jan 8"], ["Carrier", "MSC"]], factsTitle: "Transit", facts: [["Reference", "TR-220"], ["From", "Savannah"], ["To", "Poti"], ["Container", "MSCU7239411"]], activityTitle: "Milestones", activity: ["Booked", "Loaded", "Departed"] },
  { file: "16-tracking", k: "track", title: "Shipment Tracking", route: "/dashboard/tracking", nav: "Track Shipments", crumb: "Dashboard / Tracking", panels: [{ title: "Container details", desc: "MSCU7239411", rows: [["Line", "MSC"], ["Status", "info|In transit"], ["Last event", "Departed Savannah"], ["Next port", "Poti"]] }, { title: "Carrier milestones", rows: [["Dec 2", "Empty pickup"], ["Dec 9", "Loaded"], ["Dec 12", "Departed"]] }] },
  { file: "17-tracking-diagnostics", k: "list", title: "Tracking Diagnostics", route: "/dashboard/tracking-diagnostics", nav: "Tracking Diagnostics", crumb: "Dashboard / Tracking diagnostics", stats: [["Checked", "86"], ["Stale", "4"], ["Errors", "2"], ["Healthy", "80"]], columns: ["Number", "Source", "Last sync", "Result"], rows: [["MSCU7239411", "MSC", "2 hours ago", "success|Healthy"], ["TCLU8821904", "Textainer", "3 days ago", "warning|Stale"], ["CMAU4412908", "CMA CGM", "Failed", "error|Error"]] },
  { file: "18-customers", k: "list", title: "Customers", route: "/dashboard/customers", nav: "Customers", crumb: "Dashboard / Customers", action: "New customer", stats: [["Total", "54"], ["Active results", "54"], ["With balance", "17"], ["Notified", "12"]], search: "Search name or email", columns: ["Customer", "Email", "Balance", "Status"], rows: [["Northline Auto", "ap@northline.example", "$4,200", "success|Active"], ["Harbor Motors", "billing@harbor.example", "$0", "neutral|Clear"], ["Metro Fleet", "ops@metro.example", "$1,150", "warning|Due"]] },
  { file: "19-customer-new", k: "form", title: "Create Customer", route: "/dashboard/customers/new", nav: "Customers", crumb: "Dashboard / Customers / New", panel: "Customer account", submit: "Create customer", fields: [["Name", "Northline Auto"], ["Email", "ap@northline.example"], ["Phone", "+1 912 555 0142"], ["Company", "Northline Auto"], ["Role", "Customer"], ["Notify", "Email and WhatsApp"]] },
  { file: "20-partner-portals", k: "list", title: "Partner Portals", route: "/dashboard/partner-portals", nav: "Partner Portals", crumb: "Dashboard / Partner portals", action: "New portal", stats: [["Portals", "4"], ["Members", "11"], ["Assigned shipments", "27"], ["Active", "4"]], columns: ["Portal", "Members", "Shipments", "Status"], rows: [["Savannah Partners", "4", "12", "success|Active"], ["Poti Desk", "3", "8", "success|Active"], ["Batumi Agents", "2", "7", "neutral|Active"]] },
  { file: "21-partner-portal-new", k: "form", title: "Create Partner Portal", route: "/dashboard/partner-portals/new", nav: "Partner Portals", crumb: "Dashboard / Partner portals / New", panel: "Portal", submit: "Create portal", fields: [["Name", "Savannah Partners"], ["Slug", "savannah-partners"], ["Contact", "desk@savannah.example"], ["Access", "Invite only"]] },
  { file: "22-partner-portal-detail", k: "detail", title: "Savannah Partners", route: "/dashboard/partner-portals/[portalId]", nav: "Partner Portals", crumb: "Dashboard / Partner portals / Savannah Partners", badge: ["success", "Active"], action: "Add member", stats: [["Members", "4"], ["Shipments", "12"], ["Customers", "6"], ["Activity", "18"]], factsTitle: "Portal", facts: [["Slug", "savannah-partners"], ["Owner", "Desk admin"], ["Created", "Oct 2, 2026"]], activityTitle: "Assigned shipments", activity: ["2022 Honda Accord", "2019 Toyota Camry", "2020 BMW 330i"] },
  { file: "23-partner-portal-activity", k: "list", title: "Portal Activity", route: "/dashboard/partner-portals/[portalId]/activity", nav: "Partner Portals", crumb: "Dashboard / Partner portals / Activity", columns: ["When", "Actor", "Event", "Result"], rows: [["Today 09:12", "Desk admin", "Invited member", "success|Sent"], ["Yesterday", "System", "Access code rotated", "info|Updated"], ["Dec 1", "Desk admin", "Shipment assigned", "neutral|Logged"]] },
  { file: "24-finance", k: "home", title: "Finance", route: "/dashboard/finance", nav: "Finance", crumb: "Dashboard / Finance", purpose: "Overview of cash and receivables. Customer balances, bank lines, and journal entries each have their own page.", action: "Record payment", stats: [["Revenue", "$126,400"], ["Outstanding AR", "$84,200"], ["Expenses", "$18,640"], ["Net", "$107,760"]], chartTitle: "Revenue", chartDesc: "Paid invoices, six months", sideTitle: "Needs attention", lines: [["12 invoices overdue", "Open balances past due", "error", "Overdue"], ["3 companies over credit", "Review company ledgers", "warning", "Watch"], ["Office rent posted", "December operating expense", "info", "Posted"]] },
  { file: "25-office-expenses", k: "list", title: "Office & Operating Expenses", route: "/dashboard/finance/office-expenses", nav: "Office Expenses", crumb: "Dashboard / Finance / Office expenses", action: "Add expense", stats: [["This month", "$6,420"], ["This year", "$71,180"], ["Top category", "Rent"], ["Recorded", "148"]], columns: ["Title", "Category", "Payee", "Amount"], rows: [["Office rent", "Rent", "Harbor Properties", "$2,400"], ["Yard fuel", "Fuel", "Port Fuel Co", "$640"], ["Terminal fees", "Port", "GPA", "$1,180"]] },
  { file: "26-banking", k: "list", title: "Bank statement", route: "/dashboard/finance/banking", nav: "Banking", crumb: "Dashboard / Finance / Banking", purpose: "Imported bank lines. Match each row to a ledger entry. This is not a customer balance.", action: "Import statement", stats: [["Connected", "2"], ["Imported rows", "640"], ["Money in", "$96,200"], ["Money out", "$41,880"]], columns: ["Statement line", "Description", "Account", "Amount"], rows: [["Dec 4 · MSC freight", "Operating account", "Unmatched", "error|-$8,400"], ["Dec 3 · Northline payment", "Operating account", "Matched", "success|+$4,200"], ["Dec 1 · Office rent", "Operating account", "Matched", "error|-$2,400"]] },
  { file: "27-finicity-return", k: "settings", title: "Finicity Connection", route: "/dashboard/finance/banking/finicity-return", nav: "Banking", crumb: "Dashboard / Finance / Banking / Finicity", panels: [{ title: "Bank connection", desc: "Return state after the customer finishes linking.", rows: [["Provider", "Finicity"], ["Status", "success|Connected"], ["Institution", "Bank of America"], ["Next step", "Import the latest statement"]] }] },
  { file: "28-invoices", k: "list", title: "All Invoices", route: "/dashboard/invoices", nav: "Invoices", crumb: "Dashboard / Invoices", action: "New invoice", stats: [["Total", "86"], ["Paid", "52"], ["Pending", "22"], ["Overdue", "12"]], columns: ["Invoice", "Customer", "Due", "Status"], rows: [["INV-1044", "Northline Auto", "Dec 18", "warning|Pending"], ["INV-1041", "Harbor Motors", "Dec 1", "error|Overdue"], ["INV-1033", "Metro Fleet", "Nov 20", "success|Paid"]] },
  { file: "29-invoice-new", k: "form", title: "Create Draft Invoice", route: "/dashboard/invoices/new", nav: "Invoices", crumb: "Dashboard / Invoices / New", panel: "Invoice details", panelDesc: "Choose shipments or bill a customer directly.", submit: "Create draft", fields: [["Customer", "Northline Auto"], ["Due date", "Dec 28, 2026"], ["Shipment", "1HGCM82633A004352"], ["Amount", "$1,850"], ["Notes", "Ocean freight and handling"]] },
  { file: "30-invoice-detail", k: "detail", title: "INV-1044", route: "/dashboard/invoices/[id]", nav: "Invoices", crumb: "Dashboard / Invoices / INV-1044", badge: ["warning", "Pending"], action: "Record payment", secondary: "Download PDF", stats: [["Total", "$1,850"], ["Paid", "$0"], ["Balance", "$1,850"], ["Due", "Dec 18"]], factsTitle: "Invoice", facts: [["Customer", "Northline Auto"], ["Container", "MSCU7239411"], ["Vehicle", "2022 Honda Accord"], ["Issued", "Dec 4, 2026"]], activityTitle: "Line items", activity: ["Ocean freight $1,450", "Handling $280", "Documentation $120"] },
  { file: "31-companies", k: "list", title: "Company ledgers", route: "/dashboard/finance/companies", nav: "Company Ledgers", crumb: "Dashboard / Finance / Companies", purpose: "What each customer owes, plus their price list. Not the bank statement and not the journal.", action: "Open balance", stats: [["Companies", "9"], ["Open balance", "$22,400"], ["Debits", "$140,200"], ["Credits", "$117,800"]], columns: ["Customer", "Contact", "Balance", "Status"], rows: [["Horizon Auto", "ledger@horizon.example", "$8,600", "warning|Open"], ["Northline Auto", "ap@northline.example", "$4,200", "info|Current"], ["Metro Fleet", "ops@metro.example", "$0", "success|Clear"]] },
  { file: "32-company-detail", k: "detail", title: "Horizon Auto", route: "/dashboard/finance/companies/[id]", nav: "Company Ledgers", crumb: "Dashboard / Finance / Companies / Horizon Auto", badge: ["warning", "Open balance"], action: "Add entry", stats: [["Balance", "$8,600"], ["Debits", "$24,100"], ["Credits", "$15,500"], ["Shipments", "14"]], factsTitle: "Company", facts: [["Contact", "ledger@horizon.example"], ["Terms", "Net 15"], ["Price list", "Standard 2026"]], activityTitle: "Recent entries", activity: ["Debit ocean freight $1,850", "Credit wire $4,000", "Debit terminal fee $420"] },
  { file: "33-transfers", k: "list", title: "Ledger transfers", route: "/dashboard/finance/transfers", nav: "Ledger Transfers", crumb: "Dashboard / Finance / Transfers", purpose: "Move a balance from one ledger to another.", action: "Transfer", columns: ["Date", "From ledger", "To ledger", "Amount"], rows: [["Dec 5", "Operating", "Horizon Auto", "$4,000"], ["Dec 2", "Customer deposits", "Northline Auto", "$1,200"], ["Nov 28", "Operating", "Petty cash", "$300"]] },
  { file: "34-price-comparison", k: "list", title: "Price Comparison", route: "/dashboard/finance/price-comparison", nav: "Price Comparison", crumb: "Dashboard / Finance / Price comparison", stats: [["Lanes", "6"], ["Carriers", "4"], ["Best lane", "Savannah-Poti"], ["Spread", "$180"]], columns: ["Lane", "Carrier", "Rate", "Position"], rows: [["Savannah to Poti", "MSC", "$1,450", "success|Best"], ["Savannah to Batumi", "CMA CGM", "$1,520", "info|+$70"], ["Savannah to Poti", "Maersk", "$1,630", "warning|+$180"]] },
  { file: "35-ledger", k: "list", title: "General ledger", route: "/dashboard/finance/ledger", nav: "Finance", crumb: "Dashboard / Finance / Ledger", purpose: "Accounting entries. Debits and credits for the books, not a customer's open balance.", action: "Post entry", stats: [["Credits", "$117,800"], ["Debits", "$140,200"], ["Purchases", "$62,400"], ["Shipment expenses", "$21,050"]], columns: ["Entry", "Account", "Memo", "Amount"], rows: [["Dec 4 · Ocean freight", "Accounts receivable", "Shipment charge", "error|-$1,850"], ["Dec 3 · Customer wire", "Cash", "Payment received", "success|+$4,200"], ["Dec 1 · Office rent", "Expense", "Operating cost", "error|-$2,400"]] },
  { file: "36-add-expense", k: "form", title: "Add Expense", route: "/dashboard/finance/add-expense", nav: "Finance", crumb: "Dashboard / Finance / Add expense", panel: "Expense", submit: "Save expense", fields: [["Title", "Yard fuel"], ["Category", "Fuel"], ["Payee", "Port Fuel Co"], ["Amount", "$640"], ["Date", "Dec 6, 2026"], ["Shipment", "Optional"]] },
  { file: "37-record-payment", k: "form", title: "Record Payment", route: "/dashboard/finance/record-payment", nav: "Finance", crumb: "Dashboard / Finance / Record payment", panel: "Payment", panelDesc: "Apply cash to an open invoice.", submit: "Record payment", fields: [["Invoice", "INV-1044"], ["Customer", "Northline Auto"], ["Amount", "$1,850"], ["Method", "Wire"], ["Reference", "WIRE-8821"], ["Date", "Dec 7, 2026"]] },
  { file: "38-reports", k: "settings", title: "Finance Reports", route: "/dashboard/finance/reports", nav: "Finance", crumb: "Dashboard / Finance / Reports", panels: [{ title: "Reports", desc: "Jump into a saved finance view.", rows: [["Due aging", "Open invoices by age"], ["Revenue", "Paid invoices by month"], ["Dispatch spend", "Expenses on dispatches"], ["Company balances", "Open AR by company"]] }] },
  { file: "39-aging", k: "list", title: "Due Aging Report", route: "/dashboard/finance/reports/aging", nav: "Finance", crumb: "Dashboard / Finance / Reports / Aging", secondary: "Export", stats: [["Current", "$18,400"], ["1-30", "$22,100"], ["31-60", "$9,800"], ["60+", "$6,200"]], columns: ["Customer", "Current", "1-30", "60+"], rows: [["Northline Auto", "$1,850", "$2,350", "$0"], ["Harbor Motors", "$0", "$4,100", "$2,200"], ["Metro Fleet", "$640", "$0", "$510"]] },
  { file: "40-user-ledgers", k: "list", title: "User ledgers", route: "/dashboard/finance/admin/ledgers", nav: "Users", crumb: "Dashboard / Finance / Admin ledgers", purpose: "Staff view of each person's open balance. Company price lists stay on Company ledgers.", stats: [["Outstanding", "$31,400"], ["Debits", "$88,200"], ["Credits", "$56,800"], ["With balance", "17"]], columns: ["Person", "Role", "Balance", "Status"], rows: [["Northline Auto", "Customer", "$4,200", "warning|Open"], ["Harbor Motors", "Customer", "$6,300", "error|Overdue"], ["Yard admin", "Staff", "$0", "success|Clear"]] },
  { file: "41-user-ledger-detail", k: "detail", title: "Northline Auto ledger", route: "/dashboard/finance/admin/ledgers/[userId]", nav: "Users", crumb: "Dashboard / Finance / Ledgers / Northline Auto", badge: ["warning", "Open"], action: "Add transaction", stats: [["Outstanding", "$4,200"], ["Debits", "$12,600"], ["Credits", "$8,400"], ["Invoices", "6"]], factsTitle: "Account", facts: [["Email", "ap@northline.example"], ["Role", "Customer"], ["Terms", "Net 15"]], activityTitle: "Statement", activity: ["Invoice INV-1044 $1,850", "Payment wire $4,000", "Invoice INV-1012 $2,350"] },
  { file: "42-documents", k: "list", title: "Documents", route: "/dashboard/documents", nav: "Documents", crumb: "Dashboard / Documents", action: "Upload", stats: [["Company", "24"], ["Uploads", "61"], ["AI reviewed", "40"], ["Failed", "3"]], columns: ["Document", "Folder", "Coverage", "Status"], rows: [["Bill of lading MSCU7239411", "Company", "Full", "success|Reviewed"], ["Arrival notice TCLU8821904", "Uploads", "Partial", "warning|Needs review"], ["Release token scan", "Compliance", "Unreadable", "error|Failed"]] },
  { file: "43-mcp", k: "settings", title: "MCP Server", route: "/dashboard/mcp", nav: "MCP Server", crumb: "Dashboard / MCP", panels: [{ title: "Server", desc: "Model context endpoint used by operators and agents.", rows: [["Status", "success|Running"], ["Transport", "HTTP"], ["Tools", "Shipments, invoices, containers"], ["Auth", "Signed session"]] }] },
  { file: "44-ai-logs", k: "list", title: "AI Logs", route: "/dashboard/ai-logs", nav: "AI Logs", crumb: "Dashboard / AI logs", stats: [["Today", "36"], ["Success", "31"], ["Failed", "5"], ["Provider", "Configured"]], columns: ["Time", "Task", "Model", "Result"], rows: [["09:14", "Parse bill of lading", "Primary", "success|Done"], ["08:52", "Draft customer note", "Primary", "success|Done"], ["08:11", "Read damaged scan", "Primary", "error|Failed"]] },
  { file: "45-call-agent", k: "settings", title: "Call Agent", route: "/dashboard/settings/call-agent", nav: "Call Agent", crumb: "Dashboard / Settings / Call agent", panels: [{ title: "Gemini configuration", desc: "IVR assistant and live audio bridge.", rows: [["Webhook token", "success|Set"], ["Gemini Live", "success|Ready"], ["Twilio API", "warning|Check number"], ["Inspected number", "+1 912 555 0198"]] }, { title: "Twilio endpoints", desc: "Values to wire on the phone number.", rows: [["Voice URL", "/api/call-agent/voice"], ["Status callback", "/api/call-agent/status"], ["Base URL", "https://jacxi.example"]] }] },
  { file: "46-analytics", k: "home", title: "Analytics", route: "/dashboard/analytics", nav: "Analytics", crumb: "Dashboard / Analytics", purpose: "Volume and revenue. Stuck work stays on the dashboard queue.", stats: [["Shipments", "128"], ["Revenue", "$126,400"], ["Dispatch spend", "$18,420"], ["Completed", "28"]], chartTitle: "Shipment volume", chartDesc: "Six month rolling window", sideTitle: "Dispatch status mix", lines: [["Pending", "Waiting to be assigned", "neutral", "4"], ["Dispatched", "Currently moving", "info", "9"], ["Completed", "Closed dispatches", "success", "28"]] },
  { file: "47-users", k: "list", title: "Internal Users", route: "/dashboard/users", nav: "Users", crumb: "Dashboard / Users", action: "New user", stats: [["Staff", "8"], ["Customers", "54"], ["Admins", "2"], ["Disabled", "1"]], columns: ["Name", "Email", "Role", "Status"], rows: [["Yard admin", "yard@jacxi.example", "Admin", "success|Active"], ["Dispatch desk", "desk@jacxi.example", "Staff", "success|Active"], ["Former agent", "old@jacxi.example", "Staff", "neutral|Disabled"]] },
  { file: "48-user-new", k: "form", title: "Create Internal User", route: "/dashboard/users/new", nav: "Users", crumb: "Dashboard / Users / New", panel: "Account", submit: "Create user", fields: [["Name", "Dispatch desk"], ["Email", "desk@jacxi.example"], ["Role", "Staff"], ["Account type", "Internal user"], ["Phone", "+1 912 555 0160"]] },
  { file: "49-user-detail", k: "detail", title: "User profile", route: "/dashboard/users/[id]", nav: "Users", crumb: "Dashboard / Users / Northline Auto", badge: ["success", "Active"], secondary: "Edit", stats: [["Outstanding AR", "$4,200"], ["Overdue", "$0"], ["Paid", "$18,400"], ["Credit", "$5,000"]], factsTitle: "Profile", facts: [["Email", "ap@northline.example"], ["Role", "Customer"], ["Member since", "Mar 2024"]], activityTitle: "Recent shipments", activity: ["2022 Honda Accord", "2019 Toyota Camry"] },
  { file: "50-user-edit", k: "form", title: "Edit User", route: "/dashboard/users/[id]/edit", nav: "Users", crumb: "Dashboard / Users / Edit", panel: "Account", submit: "Save user", fields: [["Name", "Northline Auto"], ["Email", "ap@northline.example"], ["Role", "Customer"], ["Phone", "+1 912 555 0142"], ["Status", "Active"]] },
  { file: "51-profile", k: "settings", title: "Profile", route: "/dashboard/profile", nav: "My Profile", crumb: "Dashboard / Profile", panels: [{ title: "Personal information", rows: [["Email", "admin@jacxi.example"], ["Role", "Admin"], ["Member since", "Jan 2024"]] }, { title: "Security", rows: [["Password", "Last changed 30 days ago"], ["Login code", "success|Enabled"], ["Support notifications", "Email"]] }] },
  { file: "52-settings", k: "settings", title: "Admin Settings", route: "/dashboard/settings", nav: "My Profile", crumb: "Dashboard / Settings", panels: [{ title: "Workspace", desc: "Company defaults used across the dashboard.", rows: [["Company", "Jacxi Shipping"], ["Currency", "USD"], ["Timezone", "America/New_York"]] }, { title: "WhatsApp", desc: "Outbound customer notifications.", rows: [["Direct app", "wa.me"], ["Cloud API", "warning|Not connected"], ["Twilio", "neutral|Optional"]] }] },
  { file: "53-tracking-apis", k: "settings", title: "Tracking APIs", route: "/dashboard/settings/tracking-apis", nav: "Track Shipments", crumb: "Dashboard / Settings / Tracking APIs", panels: [{ title: "Carriers", desc: "Credentials stay on the server. This screen shows readiness only.", rows: [["MSC", "success|Configured"], ["CMA CGM", "warning|Missing key"], ["Textainer", "success|Configured"], ["Fallback", "info|Manual milestones"]] }] },
];

function renderComponents() {
  const p = new Pen();
  p.text(40, 36, "Jacxi components", { size: 22, weight: 600 });
  p.text(40, 62, "After import, turn each labeled group into a component. Colors match the screens.", { size: 13, fill: C.muted });
  const specimens = [
    ["Button / Primary", (x, y) => p.button(x, y, "New shipment", true)],
    ["Button / Secondary", (x, y) => p.button(x, y, "Export", false)],
    ["Status / In transit", (x, y) => p.pill(x, y, "In transit", "info")],
    ["Status / Released", (x, y) => p.pill(x, y, "Released", "success")],
    ["Status / Watch", (x, y) => p.pill(x, y, "Watch", "warning")],
    ["Status / Urgent", (x, y) => p.pill(x, y, "Urgent", "error")],
    ["Filter / On", (x, y) => p.chip(x, y, "At port", true)],
    ["Filter / Off", (x, y) => p.chip(x, y, "Has balance", false)],
  ];
  specimens.forEach((item, index) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const x = 40 + col * 340;
    const y = 100 + row * 90;
    p.text(x, y, item[0], { size: 12, weight: 600, fill: C.muted });
    item[1](x, y + 18);
  });
  p.text(40, 300, "Stat card", { size: 12, weight: 600, fill: C.muted });
  p.rect(40, 316, 240, 64, C.panel, 8, C.border);
  p.text(54, 336, "Open invoices", { size: 12, weight: 500, fill: C.muted });
  p.text(54, 358, "$84,200", { size: 20, weight: 600 });
  p.text(320, 300, "Nav item / Active", { size: 12, weight: 600, fill: C.muted });
  p.rect(320, 316, 200, 28, C.goldTint, 6);
  p.text(332, 330, "Shipments", { size: 13, weight: 600, fill: C.goldText });
  p.text(560, 300, "Nav item", { size: 12, weight: 600, fill: C.muted });
  p.text(560, 330, "Containers", { size: 13, weight: 500, fill: C.muted });
  p.text(40, 420, "Table row", { size: 12, weight: 600, fill: C.muted });
  p.rect(40, 436, 860, 36, C.panel, 8, C.border);
  p.text(54, 454, "1HGCM82633A004352", { size: 13 });
  p.text(280, 454, "2022 Honda Accord", { size: 13 });
  p.text(500, 454, "Northline Auto", { size: 13 });
  p.text(760, 454, "$640", { size: 13, weight: 600, anchor: "end" });
  p.pill(790, 444, "In transit", "info");
  p.text(40, 510, "Exception row", { size: 12, weight: 600, fill: C.muted });
  p.rect(40, 526, 860, 56, C.panel, 8, C.border);
  p.text(56, 546, "Dispatch DSP-1042", { size: 14, weight: 600 });
  p.text(56, 566, "Stuck at the port", { size: 12, fill: C.muted });
  p.text(620, 554, "7 days", { size: 12, weight: 600, fill: C.muted, anchor: "end" });
  p.pill(640, 544, "Watch", "warning");
  p.text(884, 554, "Open dispatch", { size: 12, weight: 600, fill: C.goldText, anchor: "end" });
  const height = Math.ceil(p.bottom + 40);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${height}" viewBox="0 0 1440 ${height}" fill="none">
  <title>Jacxi components</title>
  <rect width="1440" height="${height}" fill="${C.canvas}"/>
  ${p.parts.join("\n")}
</svg>
`;
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), "figma");
mkdirSync(outDir, { recursive: true });
for (const name of readdirSync(outDir)) {
  if (name.endsWith(".svg")) unlinkSync(join(outDir, name));
}
for (const spec of screens) {
  writeFileSync(join(outDir, `${spec.file}.svg`), render(spec), "utf8");
}
writeFileSync(join(outDir, "00-components.svg"), renderComponents(), "utf8");
console.log(`Wrote ${screens.length + 1} SVG files to ${outDir}`);
