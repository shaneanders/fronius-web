import { test } from "node:test"
import assert from "node:assert/strict"
import * as M from "../public/model.js"
import { SCENARIOS } from "../server/fixtures.js"

const json = (o) => JSON.stringify(o)

test("parsePowerFlow normalizes Fronius signs", () => {
  const s = M.parsePowerFlow(json(SCENARIOS.charging.powerFlow))
  assert.equal(s.soc, 62.4)
  assert.equal(s.batteryPower, -3850)
  assert.equal(s.solarPower, 5410)
  assert.equal(s.homePower, 1180)
  assert.equal(s.gridPower, -380)
  assert.equal(s.backupMode, false)
})

test("parsePowerFlow rejects bad JSON and missing SOC", () => {
  assert.equal(M.parsePowerFlow("not json"), null)
  assert.equal(M.parsePowerFlow(json({})), null)
  assert.equal(M.parsePowerFlow(json(SCENARIOS["no-battery"].powerFlow)), null)
})

test("parseStorage reads capacity, temperature and model", () => {
  const s = M.parseStorage(json(SCENARIOS.charging.storage))
  assert.equal(s.capacityWh, 16588)
  assert.equal(s.temperature, 27.5)
  assert.equal(s.model, "BYD Battery-Box Premium HV")
  assert.equal(M.parseStorage("{}"), null)
})

test("batteryModel doesn't repeat the maker", () => {
  assert.equal(M.batteryModel("BYD", "BYD Battery-Box"), "BYD Battery-Box")
  assert.equal(M.batteryModel("LG", "RESU 10H"), "LG RESU 10H")
  assert.equal(M.batteryModel("", "X"), "X")
})

test("pushSample keeps only the window", () => {
  let s = M.pushSample([], 0, 100, 1000)
  s = M.pushSample(s, 500, 200, 1000)
  s = M.pushSample(s, 1600, 300, 1000)
  assert.deepEqual(s.map((x) => x.watts), [300])
  assert.equal(M.averageWatts([{ watts: 100 }, { watts: 300 }]), 200)
  assert.equal(M.averageWatts([]), 0)
})

test("estimate: charging to full, discharging to reserve, idle", () => {
  assert.deepEqual(M.estimate(50, 10000, -2500, 0), { kind: "full", minutes: 120 })
  assert.deepEqual(M.estimate(50, 10000, 1000, 10), { kind: "reserve", minutes: 240 })
  assert.equal(M.estimate(50, 10000, 20, 0), null)
  assert.equal(M.estimate(100, 10000, -2000, 0), null)
  assert.equal(M.estimate(5, 10000, 1000, 10), null)
  assert.equal(M.estimate(50, 0, 1000, 0), null)
})

test("formatting", () => {
  assert.equal(M.formatDuration(0.4), "under a minute")
  assert.equal(M.formatDuration(45), "45m")
  assert.equal(M.formatDuration(120), "2h")
  assert.equal(M.formatDuration(135), "2h 15m")
  assert.equal(M.formatDuration(72 * 60), "3 days")
  assert.equal(M.formatPower(-291), "291 W")
  assert.equal(M.formatPower(8320), "8.32 kW")
  assert.equal(M.formatPower(12500), "12.5 kW")
  assert.equal(M.formatEnergy(16300), "16.3 kWh")
})

test("flows and icons", () => {
  const exporting = M.parsePowerFlow(json(SCENARIOS.exporting.powerFlow))
  assert.equal(M.batteryFlow(exporting), "Idle")
  assert.equal(M.gridFlow(exporting), "Exporting 7.17 kW")
  assert.equal(M.gridIcon(exporting), M.ICON_GRID_EXPORT)
  const importing = M.parsePowerFlow(json(SCENARIOS.importing.powerFlow))
  assert.equal(M.batteryFlow(importing), "Standby")
  assert.equal(M.gridFlow(importing), "Importing 2.95 kW")
  assert.equal(M.gridIcon(importing), M.ICON_GRID_IMPORT)
  assert.equal(M.label(null), M.ICON_UNKNOWN + " --")
  assert.equal(M.label(exporting), M.ICON_BATTERY + " 99%")
})

test("headline matches the widget panel", () => {
  const discharging = M.parsePowerFlow(json(SCENARIOS.discharging.powerFlow))
  assert.equal(M.headline(discharging, "", { kind: "reserve", minutes: 90 }, 5), "Discharging 1.24 kW · At 5% in 1h 30m")
  assert.equal(M.headline(discharging, "", { kind: "reserve", minutes: 90 }, 0), "Discharging 1.24 kW · Empty in 1h 30m")
  assert.equal(M.headline(discharging, "", null, 0), "Discharging 1.24 kW")
  assert.equal(M.headline(discharging, "unreachable", null, 0), "Fronius: unreachable")
  assert.equal(M.headline(null, "", null, 0), "Fronius: waiting for data")
})

test("battery detail text", () => {
  const storage = { capacityWh: 16588, temperature: 27.5, model: "X" }
  assert.equal(M.storedText(storage, { soc: 98.3 }), "16.3 kWh of 16.6 kWh")
  assert.equal(M.storedText(storage, null), "")
  assert.equal(M.temperatureText(storage), "27.5 °C")
  assert.equal(M.temperatureText({ temperature: null }), "")
})

test("normalizeHost and normalizeReserve", () => {
  assert.equal(M.normalizeHost(" http://inverter.lan/ "), "inverter.lan")
  assert.equal(M.normalizeHost("10.0.0.5:8080"), "10.0.0.5:8080")
  assert.equal(M.normalizeHost("bad host"), "")
  assert.equal(M.normalizeReserve("5%"), 5)
  assert.equal(M.normalizeReserve(""), 0)
  assert.equal(M.normalizeReserve(undefined), 0)
  assert.equal(M.normalizeReserve("100"), -1)
  assert.equal(M.normalizeReserve("abc"), -1)
})
