// Medium Scriptable widget: "Agent Hub" title with a green online dot,
// and six app icons in two rows of three.
// Run once inside Scriptable to download the official App Store icons.
// Each icon opens its app directly via URL scheme.
// If an app's url is "", that icon falls back to its Shortcut.

const apps = [
  { name: "Grok Bot", url: "grokbot://",      shortcut: "Open Grok Bot", id: 6794501026, fallback: "bolt.fill" },
  { name: "Muse",     url: "hatch://",        shortcut: "Open Muse",     id: 6760173601, fallback: "wand.and.stars" },
  { name: "ChatGPT",  url: "chatgpt://",      shortcut: "Open ChatGPT",  id: 6448311069, fallback: "bubble.left.fill" },
  { name: "Gemini",   url: "googlegemini://", shortcut: "Open Gemini",   id: 6477489729, fallback: "sparkles" },
  { name: "Claude",   url: "claude://",       shortcut: "Open Claude",   id: 6473753684, fallback: "asterisk" },
  { name: "OpenBot.run", url: "openbot://", shortcut: "Open OpenBot", id: 6807024266, fallback: "cpu.fill" },
];

const PER_ROW = 3;

const TILE = 44;
const RADIUS = 11;
const SYMBOL = 21;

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
widget.setPadding(8, 8, 8, 8);

const background = new LinearGradient();
background.colors = [new Color("1B1A20"), new Color("0A0A0D")];
background.locations = [0, 1];
background.startPoint = new Point(0, 0);
background.endPoint = new Point(1, 1);
widget.backgroundGradient = background;

const icons = await Promise.all(apps.map(loadIcon));

// Title row: green "online" dot + Agent Hub
const header = widget.addStack();
header.layoutHorizontally();
header.centerAlignContent();
header.setPadding(0, 8, 0, 8);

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

widget.addSpacer();

// Icons: two rows of three, spread evenly
for (let r = 0; r * PER_ROW < apps.length; r++) {
  if (r > 0) widget.addSpacer(8);
  const row = widget.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.addSpacer();

  apps.slice(r * PER_ROW, r * PER_ROW + PER_ROW).forEach((app, i) => {
    const index = r * PER_ROW + i;
    const tile = row.addStack();
    tile.size = new Size(TILE, TILE);
    tile.cornerRadius = RADIUS;
    tile.backgroundColor = new Color("24232A");
    tile.setPadding(0, 0, 0, 0);
    tile.centerAlignContent();
    tile.url = tapURL(app);

    const icon = icons[index];
    if (!icon) tile.addSpacer();

    const image = tile.addImage(icon || SFSymbol.named(app.fallback).image);
    image.imageSize = icon ? new Size(TILE, TILE) : new Size(SYMBOL, SYMBOL);
    image.cornerRadius = RADIUS;

    if (!icon) {
      image.tintColor = new Color("F2F0F6");
      tile.addSpacer();
    }

    row.addSpacer();
  });
}

widget.addSpacer();

Script.setWidget(widget);
if (config.runsInApp) await widget.presentMedium();
Script.complete();
