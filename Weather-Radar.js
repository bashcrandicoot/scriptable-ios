// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: cloud-sun-rain;

/*
  MINIMAL WEATHER RADAR
  Medium widget for Scriptable, the same wide size as Hub, Weather
  Calendar, Reminders and AI Launcher.

  RainViewer radar fills the whole widget as the background, with
  location and scan time overlaid on top (no tiles). A dark CARTO
  basemap sits under the radar tiles (no state-outline parsing).

  On the home screen the map is drawn at 1x with at most a few 256px
  tiles, so it stays under the iOS widget memory limit. In the app
  it is drawn at 2x for a sharper preview.

  Radar:  RainViewer (free, no API key, max zoom 7)
  Base:   CARTO dark_nolabels
*/

// ---------------- CONFIG ----------------
const CONFIG = {
  bgHex: "#1B1A20",           // map background
  textHex: "#F2F0F6",
  zoom: 7,                    // 3 to 7 (7 is closest); widgets cap at 6
  refreshMinutes: 15,
  // To test, center the map somewhere it is raining, e.g.
  // testLocation: { latitude: 47.61, longitude: -122.33, name: "Seattle" },
  testLocation: null,
  fallbackLocation: { latitude: 40.7128, longitude: -74.006, name: "New York" },
}
// ----------------------------------------

const TEXT = new Color(CONFIG.textHex)
const dim = (a) => new Color(CONFIG.textHex, a)

const IN_WIDGET = config.runsInWidget === true
const S = IN_WIDGET ? 1 : 2
const ZOOM = IN_WIDGET
  ? Math.max(3, Math.min(6, CONFIG.zoom))
  : Math.max(3, Math.min(7, CONFIG.zoom))
const MAP = mapSize()
const WIDTH = MAP.w * S
const HEIGHT = MAP.h * S
const TILE = 256
const CACHE_VERSION = 3

const fm = FileManager.local()
const DIR = fm.joinPath(fm.documentsDirectory(), "minimal-weather-radar")
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true)
const LOC_CACHE = fm.joinPath(DIR, "location.json")

// ---------------- ENTRY POINT ----------------
let widget
try {
  widget = await buildWidget()
} catch (e) {
  console.log("Weather Radar: " + e)
  try {
    widget = renderWidget(CONFIG.fallbackLocation, null, shortError(e))
  } catch (e2) {
    widget = new ListWidget()
    widget.backgroundColor = new Color(CONFIG.bgHex)
    const t = widget.addText("Radar: " + shortError(e))
    t.font = Font.mediumSystemFont(12)
    t.textColor = TEXT
  }
}
Script.setWidget(widget)
if (config.runsInApp) await widget.presentMedium()
Script.complete()

// ---------------- SIZE ----------------
function mapSize() {
  const family = config.widgetFamily
  let sw = 390
  try { sw = Math.min(Device.screenSize().width, Device.screenSize().height) } catch (e) {}
  if (family === "large") {
    if (sw >= 428) return { w: 364, h: 382 }
    if (sw >= 414) return { w: 360, h: 379 }
    if (sw >= 390) return { w: 338, h: 354 }
    return { w: 329, h: 345 }
  }
  if (family === "small") {
    if (sw >= 428) return { w: 170, h: 170 }
    if (sw >= 414) return { w: 169, h: 169 }
    if (sw >= 390) return { w: 158, h: 158 }
    return { w: 155, h: 155 }
  }
  // Medium (default, including in-app preview)
  if (sw >= 428) return { w: 364, h: 170 }
  if (sw >= 414) return { w: 360, h: 169 }
  if (sw >= 390) return { w: 338, h: 158 }
  return { w: 329, h: 155 }
}

function shortError(e) {
  const text = (e && e.message) ? e.message : (e + "")
  return text.replace(/^Error:\s*/, "").slice(0, 48) || "Failed"
}

// ---------------- WIDGET ----------------
async function buildWidget() {
  const loc = CONFIG.testLocation || await getLocation()
  const place = { lat: loc.latitude, lon: loc.longitude, zoom: ZOOM }
  let radar = null
  let error = ""
  try {
    radar = await loadRadar(place)
    if (!radar) error = "Unavailable"
  } catch (e) {
    console.log("Radar: " + e)
    error = shortError(e)
  }
  return renderWidget(loc, radar, error)
}

function renderWidget(loc, radar, error) {
  const w = new ListWidget()
  w.setPadding(10, 12, 10, 12)
  w.url = "weather://"   // tap opens the Apple Weather app
  w.refreshAfterDate = new Date(Date.now() + CONFIG.refreshMinutes * 60 * 1000)
  if (radar && radar.image) w.backgroundImage = radar.image
  else w.backgroundColor = new Color(CONFIG.bgHex)

  // Overlay: green "online" dot + Radar on the left, location on the right
  const head = w.addStack()
  head.layoutHorizontally()
  head.centerAlignContent()

  const glow = head.addStack()
  glow.size = new Size(12, 12)
  glow.cornerRadius = 6
  glow.backgroundColor = new Color("30D158", 0.25)
  glow.layoutHorizontally()
  glow.centerAlignContent()
  glow.addSpacer()
  const dot = glow.addStack()
  dot.size = new Size(7, 7)
  dot.cornerRadius = 3.5
  dot.backgroundColor = new Color("30D158")
  glow.addSpacer()

  head.addSpacer(7)

  const title = head.addText("Radar")
  title.font = Font.semiboldSystemFont(13)
  title.textColor = TEXT
  title.lineLimit = 1

  head.addSpacer()

  const pin = SFSymbol.named("location.fill")
  if (pin) {
    pin.applyFont(Font.mediumSystemFont(11))
    const pi = head.addImage(pin.image)
    pi.imageSize = new Size(10, 10)
    pi.tintColor = dim(0.85)
    head.addSpacer(5)
  }

  const placeName = (loc && loc.name) ? loc.name : "Current location"
  const name = head.addText(placeName.toUpperCase())
  name.font = Font.semiboldSystemFont(10)
  name.textColor = dim(0.85)
  name.lineLimit = 1
  name.minimumScaleFactor = 0.7

  w.addSpacer()

  const foot = w.addStack()
  foot.layoutHorizontally()
  foot.centerAlignContent()

  const clock = new DateFormatter()
  clock.locale = Device.locale()
  clock.useNoDateStyle()
  clock.useShortTimeStyle()

  let status = error || "Unavailable"
  if (!error && radar) {
    const scan = new Date(radar.time * 1000)
    const stale = Date.now() - scan.getTime() > 30 * 60 * 1000
    status = (stale ? "Old scan " : radar.cached ? "Saved " : "Scan ") + clock.string(scan)
  }
  const when = foot.addText(status)
  when.font = Font.mediumSystemFont(10)
  when.textColor = dim(error ? 0.95 : 0.8)
  when.lineLimit = 1
  when.minimumScaleFactor = 0.7

  foot.addSpacer()

  const credit = foot.addText("RainViewer · CARTO")
  credit.font = Font.regularSystemFont(7.5)
  credit.textColor = dim(0.6)
  credit.lineLimit = 1
  credit.minimumScaleFactor = 0.7

  return w
}

// ---------------- RADAR ----------------
function request(url) {
  const req = new Request(url)
  req.timeoutInterval = 9
  return req
}

function project(lat, lon, world) {
  const phi = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180
  return {
    x: (lon + 180) / 360 * world,
    y: (1 - Math.asinh(Math.tan(phi)) / Math.PI) * world / 2,
  }
}

function drawScrims(canvas) {
  const scrimH = Math.max(28 * S, Math.round(HEIGHT * 0.28))
  for (let i = 0; i < scrimH; i++) {
    const a = 0.62 * (1 - i / scrimH)
    canvas.setFillColor(new Color(CONFIG.bgHex, a))
    canvas.fillRect(new Rect(0, i, WIDTH, 1))
    canvas.fillRect(new Rect(0, HEIGHT - 1 - i, WIDTH, 1))
  }
}

async function radarImage(place, frame, host) {
  const w = WIDTH / S, h = HEIGHT / S
  const count = 2 ** place.zoom
  const world = count * TILE
  const center = project(place.lat, place.lon, world)
  const left = center.x - w / 2
  const top = center.y - h / 2
  const tiles = []

  for (let y = Math.floor(top / TILE); y <= Math.floor((top + h - 1) / TILE); y++) {
    if (y < 0 || y >= count) continue
    for (let x = Math.floor(left / TILE); x <= Math.floor((left + w - 1) / TILE); x++) {
      const wrapX = (x % count + count) % count
      tiles.push({
        base: "https://a.basemaps.cartocdn.com/dark_nolabels/" + place.zoom + "/" + wrapX + "/" + y + ".png",
        radar: host + frame.path + "/256/" + place.zoom + "/" + wrapX + "/" + y + "/2/1_1.png",
        x: x * TILE - left,
        y: y * TILE - top,
      })
    }
  }

  const packed = await Promise.all(tiles.map(async (tile) => {
    let base = null
    let radar = null
    try { base = await request(tile.base).loadImage() } catch (e) {}
    try { radar = await request(tile.radar).loadImage() } catch (e) {}
    return { base, radar, x: tile.x, y: tile.y }
  }))

  const canvas = new DrawContext()
  canvas.size = new Size(WIDTH, HEIGHT)
  canvas.opaque = true
  canvas.respectScreenScale = false
  canvas.setFillColor(new Color(CONFIG.bgHex))
  canvas.fillRect(new Rect(0, 0, WIDTH, HEIGHT))

  for (const tile of packed) {
    if (tile.base) canvas.drawImageInRect(tile.base, new Rect(tile.x * S, tile.y * S, TILE * S, TILE * S))
  }
  let drewRadar = false
  for (const tile of packed) {
    if (tile.radar) {
      canvas.drawImageInRect(tile.radar, new Rect(tile.x * S, tile.y * S, TILE * S, TILE * S))
      drewRadar = true
    }
    tile.base = null
    tile.radar = null
  }

  if (!drewRadar) throw new Error("No radar tiles")

  // You-are-here marker
  const x = WIDTH / 2
  const y = HEIGHT / 2
  canvas.setFillColor(new Color(CONFIG.bgHex, 0.86))
  canvas.fillEllipse(new Rect(x - 7 * S, y - 7 * S, 14 * S, 14 * S))
  canvas.setStrokeColor(dim(0.8))
  canvas.setLineWidth(1.2 * S)
  canvas.strokeEllipse(new Rect(x - 6 * S, y - 6 * S, 12 * S, 12 * S))
  canvas.setFillColor(TEXT)
  canvas.fillEllipse(new Rect(x - 2 * S, y - 2 * S, 4 * S, 4 * S))

  drawScrims(canvas)
  return canvas.getImage()
}

async function loadRadar(place) {
  const path = fm.joinPath(DIR, [place.lat.toFixed(4), place.lon.toFixed(4), place.zoom, "v" + CACHE_VERSION, WIDTH + "x" + HEIGHT].join("_") + ".json")
  let cached

  try {
    if (fm.fileExists(path)) cached = JSON.parse(fm.readString(path))
  } catch (error) {
    console.log(error)
    cached = null
  }

  const cacheFits = (entry) => entry && entry.png && entry.v === CACHE_VERSION && entry.w === WIDTH && entry.h === HEIGHT

  try {
    const meta = await request("https://api.rainviewer.com/public/weather-maps.json").loadJSON()
    const frames = (meta.radar && meta.radar.past) || []
    const frame = frames[frames.length - 1]

    if (!frame || !frame.path || !frame.time || !meta.host || !meta.host.startsWith("https://")) {
      throw new Error("No radar scan returned.")
    }

    if (cacheFits(cached) && cached.time === frame.time) {
      const image = Image.fromData(Data.fromBase64String(cached.png))
      cached = null
      if (image) return { image, time: frame.time, cached: false }
    }

    const image = await radarImage(place, frame, meta.host)
    if (!IN_WIDGET) {
      try {
        const png = Data.fromPNG(image).toBase64String()
        fm.writeString(path, JSON.stringify({
          v: CACHE_VERSION,
          w: WIDTH,
          h: HEIGHT,
          time: frame.time,
          png,
        }))
      } catch (error) {
        console.log("Radar cache: " + error)
      }
    }
    return { image, time: frame.time, cached: false }
  } catch (error) {
    console.log("Radar: " + error)
    if (cacheFits(cached)) {
      const time = cached.time
      const image = Image.fromData(Data.fromBase64String(cached.png))
      cached = null
      if (image) return { image, time, cached: true }
    }
    throw error
  }
}

// ---------------- LOCATION ----------------
async function getLocation() {
  try {
    Location.setAccuracyToThreeKilometers()
    const l = await Location.current()
    let name = ""
    try {
      const geo = await Location.reverseGeocode(l.latitude, l.longitude)
      if (geo && geo.length) name = geo[0].locality || geo[0].subAdministrativeArea || geo[0].name || ""
    } catch (e) {}
    const loc = { latitude: l.latitude, longitude: l.longitude, name }
    fm.writeString(LOC_CACHE, JSON.stringify(loc))
    return loc
  } catch (e) {
    if (fm.fileExists(LOC_CACHE)) return JSON.parse(fm.readString(LOC_CACHE))
    return CONFIG.fallbackLocation
  }
}
