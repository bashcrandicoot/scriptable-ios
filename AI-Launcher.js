// Scriptable widget (small, medium, large): "Agent Hub" title with a green
// online dot, and five app launchers on wide tiles filling two balanced rows (2 + 3).
// Run once inside Scriptable to download the official App Store icons.
// Each tile opens its app directly via URL scheme.
// If an app's url is "", that tile falls back to its Shortcut.

const apps = [
  { name: "Grok Bot", url: "grokbot://",      shortcut: "Open Grok Bot", id: 6794501026, fallback: "bolt.fill" },
  { name: "Muse",     url: "hatch://",        shortcut: "Open Muse",     id: 6760173601, fallback: "wand.and.stars" },
  { name: "ChatGPT",  url: "chatgpt://",      shortcut: "Open ChatGPT",  id: 6448311069, fallback: "bubble.left.fill" },
  { name: "Gemini",   url: "googlegemini://", shortcut: "Open Gemini",   id: 6477489729, fallback: "sparkles" },
  { name: "Claude",   url: "claude://",       shortcut: "Open Claude",   id: 6473753684, fallback: "asterisk" },
];

const MAX_COLS = 3;
const ROWS = Math.max(1, Math.ceil(apps.length / MAX_COLS));
const basePerRow = Math.floor(apps.length / ROWS);
const extraRows = apps.length % ROWS;
const ROW_COUNTS = Array.from(
  { length: ROWS },
  (_, r) => basePerRow + (r >= ROWS - extraRows ? 1 : 0)
);
const MAX_ROW_COLS = Math.max(1, ...ROW_COUNTS);

const WIDGET_SIZES = {
  "430x932": { small: [170, 170], medium: [364, 170], large: [364, 382] },
  "428x926": { small: [170, 170], medium: [364, 170], large: [364, 382] },
  "414x896": { small: [169, 169], medium: [360, 169], large: [360, 376] },
  "414x736": { small: [159, 159], medium: [348, 159], large: [348, 357] },
  "393x852": { small: [158, 158], medium: [338, 158], large: [338, 354] },
  "390x844": { small: [158, 158], medium: [338, 158], large: [338, 354] },
  "375x812": { small: [155, 155], medium: [329, 155], large: [329, 345] },
  "375x667": { small: [148, 148], medium: [321, 148], large: [321, 324] },
  "360x780": { small: [146, 146], medium: [312, 146], large: [312, 327] },
  "320x568": { small: [141, 141], medium: [291, 141], large: [291, 299] },
};

function getWidgetSize(family) {
  const screen = Device.screenSize();
  const shortSide = Math.round(Math.min(screen.width, screen.height));
  const longSide = Math.round(Math.max(screen.width, screen.height));
  const key = `${shortSide}x${longSide}`;
  const table = WIDGET_SIZES[key];
  if (table?.[family]) return { width: table[family][0], height: table[family][1] };

  const base = WIDGET_SIZES["390x844"][family] || WIDGET_SIZES["390x844"].medium;
  const scale = shortSide > 0 ? shortSide / 390 : 1;
  return {
    width: Math.round(base[0] * scale),
    height: Math.round(base[1] * scale),
  };
}

const family = ["small", "medium", "large"].includes(config.widgetFamily)
  ? config.widgetFamily
  : "medium";
const widgetSize = getWidgetSize(family);

const isSmall = family === "small";
const PAD = isSmall ? 8 : 12;
const GAP = isSmall ? 6 : 8;
const HEADER_HEIGHT = 18;
const HEADER_GAP = isSmall ? 6 : 8;

const contentW = widgetSize.width - PAD * 2;
const contentH = widgetSize.height - PAD * 2;
const gridH = contentH - HEADER_HEIGHT - HEADER_GAP;
const minTileW = Math.max(1, Math.floor((contentW - GAP * (MAX_ROW_COLS - 1)) / MAX_ROW_COLS));
const tileH = Math.max(1, Math.floor((gridH - GAP * (ROWS - 1)) / ROWS));
const leftoverH = Math.max(0, gridH - (tileH * ROWS + GAP * (ROWS - 1)));
const tileRadius = Math.min(12, tileH / 2);

const iconSize = Math.round(Math.min(minTileW, tileH) * 0.78);
const iconRadius = Math.round(iconSize * 0.225);
const symbolSize = Math.round(iconSize * 0.55);

function tapURL(app) {
  if (app.url) return app.url;
  return `shortcuts://run-shortcut?name=${encodeURIComponent(app.shortcut)}`;
}

const files = FileManager.local();
const cache = files.joinPath(files.documentsDirectory(), "AI-Launcher-Icons");
if (!files.fileExists(cache)) files.createDirectory(cache, true);

async function loadIcon(app) {
  const path = files.joinPath(cache, `${app.id}.img`);

  if (files.fileExists(path)) {
    const cached = files.readImage(path);
    if (cached) return cached;
  }

  if (!config.runsInApp) return null;

  let artwork;
  try {
    const lookup = new Request(`https://itunes.apple.com/lookup?country=us&id=${app.id}`);
    lookup.timeoutInterval = 8;
    const data = await lookup.loadJSON();
    artwork = data.results?.[0]?.artworkUrl512 || data.results?.[0]?.artworkUrl100;
  } catch (error) {
    console.log(`${app.name} artwork lookup: ${error}`);
  }

  try {
    if (!artwork) {
      const store = new Request(`https://apps.apple.com/us/app/id${app.id}`);
      store.timeoutInterval = 8;
      const html = await store.loadString();
      const tags = html.match(/<meta\b[^>]*>/gi) || [];
      const tag = tags.find(t => /\bproperty=["']og:image["']/i.test(t));
      artwork = tag?.match(/\bcontent=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, "&");
    }

    if (!artwork?.startsWith("https://")) return null;

    const request = new Request(artwork);
    request.timeoutInterval = 8;
    const icon = await request.loadImage();
    files.writeImage(path, icon);
    return icon;
  } catch (error) {
    console.log(`${app.name} icon: ${error}`);
    return null;
  }
}

const widget = new ListWidget();
widget.setPadding(PAD, PAD, PAD, PAD);


const background = new LinearGradient();
background.colors = [new Color("1B1A20"), new Color("0A0A0D")];
background.locations = [0, 1];
background.startPoint = new Point(0, 0);
background.endPoint = new Point(1, 1);
widget.backgroundGradient = background;

const icons = await Promise.all(apps.map(loadIcon));

// Title row: green "online" dot + Agent Hub
const header = widget.addStack();
header.size = new Size(contentW, HEADER_HEIGHT);
header.layoutHorizontally();
header.centerAlignContent();

const glow = header.addStack();
glow.size = new Size(12, 12);
glow.cornerRadius = 6;
glow.backgroundColor = new Color("30D158", 0.25);
glow.centerAlignContent();
glow.layoutHorizontally();
glow.addSpacer();
const dot = glow.addStack();
dot.size = new Size(7, 7);
dot.cornerRadius = 3.5;
dot.backgroundColor = new Color("30D158");
glow.addSpacer();

header.addSpacer(7);

const title = header.addText("Agent Hub");
title.font = Font.semiboldSystemFont(13);
title.textColor = new Color("F2F0F6");
title.lineLimit = 1;

header.addSpacer();

widget.addSpacer(HEADER_GAP);

// Icons: two balanced rows (2 on top, 3 on bottom) of wide tiles filling the remaining space
let offset = 0;
for (let r = 0; r < ROWS; r++) {
  const count = ROW_COUNTS[r];
  if (r > 0) widget.addSpacer(GAP);
  const rowH = tileH + (r < leftoverH ? 1 : 0);
  const rowTileW = Math.max(1, Math.floor((contentW - GAP * (count - 1)) / count));
  const rowLeftoverW = Math.max(0, contentW - (rowTileW * count + GAP * (count - 1)));
  const row = widget.addStack();
  row.size = new Size(contentW, rowH);
  row.layoutHorizontally();
  row.centerAlignContent();

  apps.slice(offset, offset + count).forEach((app, i) => {
    if (i > 0) row.addSpacer(GAP);
    const colW = rowTileW + (i < rowLeftoverW ? 1 : 0);
    const index = offset + i;
    const tile = row.addStack();
    tile.size = new Size(colW, rowH);
    tile.cornerRadius = tileRadius;
    tile.backgroundColor = new Color("24232A");
    tile.setPadding(0, 0, 0, 0);
    tile.layoutHorizontally();
    tile.centerAlignContent();
    tile.url = tapURL(app);

    const icon = icons[index];
    tile.addSpacer();

    const image = tile.addImage(icon || SFSymbol.named(app.fallback).image);
    image.imageSize = icon ? new Size(iconSize, iconSize) : new Size(symbolSize, symbolSize);
    image.applyFittingContentMode();
    image.centerAlignImage();

    if (icon) {
      image.cornerRadius = iconRadius;
    } else {
      image.tintColor = new Color("F2F0F6");
    }

    tile.addSpacer();
  });

  offset += count;
}

Script.setWidget(widget);
if (config.runsInApp) await widget.presentMedium();
Script.complete();
