import {
  SAMPLE_WINDOW_MS,
  averageWatts,
  estimate,
  parsePowerFlow,
  parseStorage,
  pushSample,
} from "../public/model.js"
import { POWER_FLOW_PATH, STORAGE_PATH } from "./inverter.js"

// Holds the latest Reading, the Battery details and the Sample window, the way
// the widget's BarWidget.qml does. Every open page shares this one copy, so
// the inverter is asked once per poll, however many devices are watching.
//
// client: { get(path) -> { status, text } }, or null when no address is set.
export function createPoller({ client, reservePercent = 0, now = Date.now }) {
  let state = null
  let storage = null
  let samples = []
  let error = client ? "" : "no inverter address set"
  let updatedAt = null
  let inFlight = null
  let lastStarted = 0

  async function readPowerFlow() {
    const res = await client.get(POWER_FLOW_PATH)
    if (res.status !== 200) {
      error = res.status === 0 ? "unreachable" : "HTTP " + res.status
      return
    }
    const parsed = parsePowerFlow(res.text)
    if (!parsed) {
      error = "no battery SOC in response"
      return
    }
    const t = now()
    samples = pushSample(samples, t, parsed.batteryPower, SAMPLE_WINDOW_MS)
    state = parsed
    error = ""
    updatedAt = t
  }

  // Capacity and temperature are extras: the page still works without them.
  async function readStorage() {
    const res = await client.get(STORAGE_PATH)
    if (res.status !== 200) return
    const parsed = parseStorage(res.text)
    if (parsed) storage = parsed
  }

  // Concurrent callers share one round of requests.
  function refresh() {
    if (!client) return Promise.resolve()
    if (!inFlight) {
      lastStarted = now()
      inFlight = Promise.all([readPowerFlow(), readStorage()]).finally(() => {
        inFlight = null
      })
    }
    return inFlight
  }

  // For on-demand refreshes from the page: skips the inverter when it was
  // asked moments ago, so a held-down key can't flood it.
  function refreshIfOlderThan(ms) {
    if (inFlight || now() - lastStarted >= ms) return refresh()
    return Promise.resolve()
  }

  function snapshot() {
    const live = error === "" ? state : null
    return {
      live,
      storage: live ? storage : null,
      estimate: live && storage
        ? estimate(live.soc, storage.capacityWh, averageWatts(samples), reservePercent)
        : null,
      error,
      reservePercent,
      updatedAt,
    }
  }

  return { refresh, refreshIfOlderThan, snapshot }
}
