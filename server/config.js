import { normalizeHost, normalizeReserve } from "../public/model.js"
import { SCENARIOS } from "./fixtures.js"

// Reads settings from the environment. Returns { config } or { errors }.
// A missing FRONIUS_HOST is not an error: the page then says so, as the
// widget does, rather than the container failing to start.
export function readConfig(env) {
  const errors = []

  const mock = (env.FRONIUS_MOCK || "").trim()
  if (mock !== "" && !SCENARIOS[mock])
    errors.push(`FRONIUS_MOCK must be one of: ${Object.keys(SCENARIOS).join(", ")}`)

  const rawHost = (env.FRONIUS_HOST || "").trim()
  const host = normalizeHost(rawHost)
  if (rawHost !== "" && host === "")
    errors.push(`FRONIUS_HOST "${rawHost}" is not an IP address or hostname`)

  const reservePercent = normalizeReserve(env.FRONIUS_RESERVE_PERCENT)
  if (reservePercent < 0)
    errors.push("FRONIUS_RESERVE_PERCENT must be a percentage below 100")

  const pollSeconds = integer(env.FRONIUS_POLL_SECONDS, 30)
  if (pollSeconds === null) errors.push("FRONIUS_POLL_SECONDS must be a whole number")

  const port = integer(env.PORT, 8080)
  if (port === null || port < 1 || port > 65535) errors.push("PORT must be between 1 and 65535")

  if (errors.length > 0) return { errors }
  return {
    config: {
      host,
      mock,
      reservePercent,
      // Same floor as the widget: the inverter shouldn't be hammered.
      pollSeconds: Math.max(5, pollSeconds),
      port,
    },
  }
}

function integer(text, fallback) {
  const trimmed = String(text ?? "").trim()
  if (trimmed === "") return fallback
  return /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : null
}
