import { test } from "node:test"
import assert from "node:assert/strict"
import { createPoller } from "../server/poller.js"
import { createMockClient } from "../server/inverter.js"

test("no client: says no address is set", async () => {
  const p = createPoller({ client: null })
  await p.refresh()
  assert.equal(p.snapshot().error, "no inverter address set")
  assert.equal(p.snapshot().live, null)
})

test("reads power flow and storage, and estimates", async () => {
  const p = createPoller({ client: createMockClient("discharging"), reservePercent: 5, now: () => 1000 })
  await p.refresh()
  const s = p.snapshot()
  assert.equal(s.error, "")
  assert.equal(s.live.soc, 48)
  assert.equal(s.storage.capacityWh, 16588)
  assert.equal(s.estimate.kind, "reserve")
  assert.ok(Math.abs(s.estimate.minutes - (43 / 100) * 16588 / 1240 * 60) < 1e-9)
  assert.equal(s.updatedAt, 1000)
})

test("estimate averages the sample window", async () => {
  let t = 0
  let watts = 1000
  const client = {
    async get(path) {
      if (path.startsWith("GetStorage")) return { status: 200, text: JSON.stringify({ Body: { Data: { 0: { Controller: { Capacity_Maximum: 10000, Details: {} } } } } }) }
      return { status: 200, text: JSON.stringify({ Body: { Data: { Inverters: { 1: { SOC: 50 } }, Site: { P_Akku: watts } } } }) }
    },
  }
  const p = createPoller({ client, now: () => t })
  await p.refresh()
  t = 60_000; watts = 3000
  await p.refresh()
  assert.equal(p.snapshot().estimate.minutes, 0.5 * 10000 / 2000 * 60)
  t = 400_000; watts = 500
  await p.refresh() // the first two samples have left the window
  assert.equal(p.snapshot().estimate.minutes, 0.5 * 10000 / 500 * 60)
})

test("unreachable and HTTP errors hide the reading", async () => {
  let status = 200
  const ok = createMockClient("charging")
  const client = { async get(path) { return status === 200 ? ok.get(path) : { status, text: "" } } }
  const p = createPoller({ client })
  await p.refresh()
  assert.ok(p.snapshot().live)
  status = 0
  await p.refresh()
  assert.equal(p.snapshot().error, "unreachable")
  assert.equal(p.snapshot().live, null)
  assert.equal(p.snapshot().storage, null)
  status = 503
  await p.refresh()
  assert.equal(p.snapshot().error, "HTTP 503")
  status = 200
  await p.refresh()
  assert.equal(p.snapshot().error, "")
})

test("no SOC in response", async () => {
  const p = createPoller({ client: createMockClient("no-battery") })
  await p.refresh()
  assert.equal(p.snapshot().error, "no battery SOC in response")
})

test("missing storage endpoint is fine", async () => {
  const p = createPoller({ client: createMockClient("no-storage") })
  await p.refresh()
  assert.ok(p.snapshot().live)
  assert.equal(p.snapshot().storage, null)
  assert.equal(p.snapshot().estimate, null)
})

test("concurrent refreshes share one round; on-demand refresh is throttled", async () => {
  let calls = 0
  let t = 0
  const mock = createMockClient("charging")
  const client = { async get(path) { calls++; return mock.get(path) } }
  const p = createPoller({ client, now: () => t })
  await Promise.all([p.refresh(), p.refresh()])
  assert.equal(calls, 2)
  t = 1000
  await p.refreshIfOlderThan(2000)
  assert.equal(calls, 2)
  t = 2500
  await p.refreshIfOlderThan(2000)
  assert.equal(calls, 4)
})
