import { SCENARIOS } from "./fixtures.js"

// A source of Solar API responses: get(path) -> { status, text }.
// status 0 means the inverter could not be reached, as with the widget's XHR.
// Only GET requests are ever sent: nothing here can change the inverter.

export const POWER_FLOW_PATH = "GetPowerFlowRealtimeData.fcgi"
export const STORAGE_PATH = "GetStorageRealtimeData.cgi?Scope=System"

export function createInverterClient(host, { timeoutMs = 10_000 } = {}) {
  return {
    async get(path) {
      try {
        const res = await fetch(`http://${host}/solar_api/v1/${path}`, {
          method: "GET",
          signal: AbortSignal.timeout(timeoutMs),
        })
        return { status: res.status, text: await res.text() }
      } catch {
        return { status: 0, text: "" }
      }
    },
  }
}

// Serves canned responses for one scenario, for development without an
// inverter.
export function createMockClient(scenarioName) {
  const scenario = SCENARIOS[scenarioName]
  if (!scenario) throw new Error(`unknown mock scenario: ${scenarioName}`)
  return {
    async get(path) {
      const body = path === POWER_FLOW_PATH ? scenario.powerFlow : scenario.storage
      if (body === undefined) return { status: 0, text: "" }
      if (body === null) return { status: 404, text: "" }
      return { status: 200, text: JSON.stringify(body) }
    },
  }
}

