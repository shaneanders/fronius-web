import { test } from "node:test"
import assert from "node:assert/strict"
import { readConfig } from "../server/config.js"

test("defaults", () => {
  assert.deepEqual(readConfig({}).config, { host: "", mock: "", reservePercent: 0, pollSeconds: 30, port: 8080 })
})

test("reads and normalizes values", () => {
  const { config } = readConfig({ FRONIUS_HOST: "http://192.168.1.50/", FRONIUS_RESERVE_PERCENT: "5%", FRONIUS_POLL_SECONDS: "2", PORT: "3000" })
  assert.deepEqual(config, { host: "192.168.1.50", mock: "", reservePercent: 5, pollSeconds: 5, port: 3000 })
})

test("rejects bad values", () => {
  const { errors } = readConfig({ FRONIUS_HOST: "not a host", FRONIUS_RESERVE_PERCENT: "120", FRONIUS_POLL_SECONDS: "x", PORT: "0", FRONIUS_MOCK: "nope" })
  assert.equal(errors.length, 5)
})
