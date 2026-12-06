# scriptable-ios

Home screen widgets for [Scriptable](https://scriptable.app) on iOS.

Native transparent widget backgrounds require Scriptable 1.8.1+ and iOS/iPadOS 27.2+.

| Script | Widget size | What it shows |
| --- | --- | --- |
| `AI-Launcher.js` | Medium | "Agent Hub" with a green online dot, and Grok Bot, Muse, ChatGPT, Gemini, and Claude icons in one row that open each app |
| `Weather-Calendar.js` | Medium | Current weather and the month calendar with event dots |
| `Weather-Radar.js` | Medium | RainViewer radar filling the widget, drawn on a dark background with US state outlines, and your location and scan time overlaid |
| `Reminders.js` | Medium | Your next open reminders, overdue first, with due dates and an open count |
| `Daily-Pulse.js` | Large | Progress rings (day, tasks, battery), next event with a live countdown, and a 12-hour temperature curve. Design: [Figma](https://www.figma.com/design/mnzpp4k1jlRcurEIEkVcuP) |
| `Hub.js` | Medium | Personal hub: battery, next sunset or sunrise, air quality and UV, and week and year progress |
| `Loader.js` | Any | Downloads and runs the latest version of one of the scripts above |

## Setup

1. Add `Loader.js` to Scriptable (it is the only script that goes on the phone).
2. Add a Scriptable widget, set **Script** to `Loader`, and set **Parameter** to the script name without `.js`:
   - `AI-Launcher` (medium)
   - `Weather-Calendar` (medium)
   - `Weather-Radar` (medium)
   - `Reminders` (medium)
   - `Daily-Pulse` (large)
   - `Hub` (medium)
3. Run `Loader` inside Scriptable once with `DEFAULT` set to `"AI-Launcher"` so the app icons download.

Edit a script here and the widgets pick up the change on their next refresh. The loader keeps the last downloaded copy, so widgets still work offline.

## One loader per widget

If you'd rather not use the Parameter field, the `loaders/` folder has a loader for each widget with the script name built in. Add the one you want to Scriptable and pick it as the widget's script.

## Data sources

- Weather: [Open-Meteo](https://open-meteo.com)
- Radar: [RainViewer](https://www.rainviewer.com) (free, no API key); state outlines from a compact file in `data/us-states-lines.json` (simplified from [us-atlas](https://github.com/topojson/us-atlas))
