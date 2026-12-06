import * as Model from "./model.js"
import { COOKIE, COOKIE_MAX_AGE, THEMES, themeFromCookie } from "./themes.js"

// Shows the server's latest snapshot, laid out like the widget's Panel.qml.
// The server does all talking to the inverter; this only asks the server.

const $ = (id) => document.getElementById(id)

const SERVER_UNREACHABLE = "Can't reach the Fronius web server"

let pollSeconds = 30
let timer = null
let lastSoc = undefined
let currentSoc = null
let refreshing = 0

// Icons that never change, set from the model so the glyphs live in one place.
$("solar-icon").textContent = Model.ICON_SOLAR
$("battery-icon").textContent = Model.ICON_BATTERY
$("home-icon").textContent = Model.ICON_HOME
$("energy-icon").textContent = Model.ICON_ENERGY
$("temperature-icon").textContent = Model.ICON_TEMPERATURE
$("info-icon").textContent = Model.ICON_INFO

function render(snapshot, serverError) {
  const live = snapshot ? snapshot.live : null
  const storage = snapshot ? snapshot.storage : null
  const error = serverError || (snapshot ? snapshot.error : "")

  $("hero").textContent = Model.label(live)

  const headline = serverError
    ? SERVER_UNREACHABLE
    : Model.headline(live, error, snapshot.estimate, snapshot.reservePercent)
  $("headline").textContent = headline
  $("headline").classList.toggle("error", error !== "")

  $("backup").hidden = !(live && live.backupMode)

  $("flow").hidden = !live
  if (live) {
    $("solar").textContent = Model.formatPower(live.solarPower)
    $("battery").textContent = Model.batteryFlow(live)
    $("home").textContent = Model.formatPower(live.homePower)
    $("grid-icon").textContent = Model.gridIcon(live)
    $("grid").textContent = Model.gridFlow(live)
  }

  $("details").hidden = !storage
  if (storage) {
    $("stored").textContent = Model.storedText(storage, live)
    $("stored-row").hidden = $("stored").textContent === ""
    $("temperature").textContent = Model.temperatureText(storage)
    $("temperature-row").hidden = storage.temperature === null
    $("model").textContent = storage.model
    $("model-row").hidden = storage.model === ""
  }

  document.title = live ? `${Math.round(live.soc)}% · Fronius` : "Fronius"
  currentSoc = live ? live.soc : null
  updateFavicon(currentSoc)
}

// refresh: ask the server for a fresh Reading rather than its latest one.
// Used for the first load (so a pull-to-reload is fresh), returning to the
// page, a tap on the percentage and the `r` key.
async function load(refresh = false) {
  clearTimeout(timer)
  const hero = $("hero")
  // Shown for at least a moment, so a quick answer still reads as a response.
  const dimmed = refresh ? new Promise((r) => setTimeout(r, 300)) : null
  if (refresh) { refreshing++; hero.classList.add("refreshing") }
  try {
    const res = await fetch(refresh ? "/api/state?refresh" : "/api/state", { cache: "no-store" })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const snapshot = await res.json()
    pollSeconds = snapshot.pollSeconds || pollSeconds
    render(snapshot, "")
  } catch {
    render(null, SERVER_UNREACHABLE)
  }
  if (dimmed) dimmed.then(() => { if (--refreshing === 0) hero.classList.remove("refreshing") })
  schedule()
}

function schedule() {
  clearTimeout(timer)
  // A hidden tab doesn't need updating; it catches up when shown again.
  if (document.visibilityState === "visible") timer = setTimeout(load, pollSeconds * 1000)
}

// The bar icon, drawn with the Nerd Font so the tab shows the same glyph, and
// outlined when there's no reading.
async function updateFavicon(soc) {
  const key = soc === null ? null : Math.round(soc)
  if (key === lastSoc) return
  lastSoc = key
  await document.fonts.load('48px "JetBrainsMono Nerd Font"', Model.ICON_BATTERY)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--border").trim() || "#7aa2f7"
  ctx.font = '56px "JetBrainsMono Nerd Font"'
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(Model.barIcon(soc === null ? null : { soc }), 32, 34)
  $("favicon").href = canvas.toDataURL("image/png")
}

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  if (event.key === "r" || event.key === "R") load(true)
  else if (event.key === "s" || event.key === "S") showSettings(!settingsOpen())
  else if (event.key === "Escape" && settingsOpen()) showSettings(false)
})

$("hero").addEventListener("click", () => load(true))

// Settings: the Theme, swapped in for the readings behind the gear, as in the
// widget. The server already drew the page in the saved Theme.

const GEAR = Model.ICON_GEAR
const CLOSE = Model.ICON_CLOSE
const MARK = Model.ICON_MARK

function showSettings(show) {
  document.querySelector(".card").classList.toggle("settings-open", show)
  const gear = $("gear")
  gear.textContent = show ? CLOSE : GEAR
  gear.title = show ? "Back (Esc)" : "Settings (s)"
  gear.setAttribute("aria-expanded", String(show))
  if (show) $("themes").querySelector('[aria-checked="true"]').focus()
  else if (document.activeElement && document.activeElement.closest("#settings")) gear.focus()
}

const settingsOpen = () => document.querySelector(".card").classList.contains("settings-open")

function markTheme(slug) {
  for (const button of $("themes").children) {
    const current = button.dataset.theme === slug
    button.setAttribute("aria-checked", String(current))
    button.querySelector(".icon").textContent = current ? MARK : ""
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme.slug
  document.cookie = `${COOKIE}=${theme.slug}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax`
  document.querySelector('meta[name="theme-color"]').content = theme.page
  markTheme(theme.slug)
  lastSoc = undefined   // redraw the tab icon in the new accent
  updateFavicon(currentSoc)
}

for (const theme of THEMES) {
  const button = document.createElement("button")
  button.type = "button"
  button.className = "choice"
  button.role = "radio"
  button.dataset.theme = theme.slug
  const mark = document.createElement("span")
  mark.className = "icon"
  button.append(mark, theme.name)
  button.addEventListener("click", () => applyTheme(theme))
  $("themes").append(button)
}
markTheme(themeFromCookie(document.cookie).slug)

$("gear").addEventListener("click", () => showSettings(!settingsOpen()))

// Coming back to the tab, or reopening the home screen app (which has no
// pull-to-reload), shows a fresh reading.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") load(true)
  else clearTimeout(timer)
})

load(true)
