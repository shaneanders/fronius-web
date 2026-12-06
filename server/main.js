import { createServer } from "node:http"
import { fileURLToPath } from "node:url"
import { createApp, loadStatic } from "./app.js"
import { readConfig } from "./config.js"
import { createInverterClient, createMockClient } from "./inverter.js"
import { createPoller } from "./poller.js"

const { config, errors } = readConfig(process.env)
if (errors) {
  for (const e of errors) console.error(`fronius-web: ${e}`)
  process.exit(1)
}

const client = config.mock
  ? createMockClient(config.mock)
  : config.host ? createInverterClient(config.host) : null
const poller = createPoller({ client, reservePercent: config.reservePercent })
const files = loadStatic(fileURLToPath(new URL("../public", import.meta.url)))
const server = createServer(createApp({ poller, files, pollSeconds: config.pollSeconds }))

// Chained rather than setInterval so a slow inverter never gets overlapping
// requests.
let timer = null
async function poll() {
  await poller.refresh()
  timer = setTimeout(poll, config.pollSeconds * 1000)
}

server.listen(config.port, () => {
  const source = config.mock ? `mock scenario "${config.mock}"` : config.host || "no inverter (FRONIUS_HOST unset)"
  console.log(`fronius-web: http://localhost:${config.port} reading ${source}, every ${config.pollSeconds}s`)
  poll()
})

// As PID 1 in a container, Node gets no default signal handling.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    clearTimeout(timer)
    server.close(() => process.exit(0))
    server.closeAllConnections()
  })
}
