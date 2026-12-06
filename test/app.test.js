import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { fileURLToPath } from "node:url"
import { createApp, loadStatic } from "../server/app.js"
import { createPoller } from "../server/poller.js"
import { createMockClient } from "../server/inverter.js"
import { DEFAULT_THEME, THEMES } from "../public/themes.js"

let server
let base

before(async () => {
  const poller = createPoller({ client: createMockClient("exporting") })
  await poller.refresh()
  const files = loadStatic(fileURLToPath(new URL("../public", import.meta.url)))
  server = createServer(createApp({ poller, files, pollSeconds: 30 }))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  base = `http://127.0.0.1:${server.address().port}`
})

after(() => server.close())

test("serves the page, model and fonts", async () => {
  for (const [path, type] of [["/", "text/html"], ["/app.js", "text/javascript"], ["/model.js", "text/javascript"], ["/fonts/JetBrainsMonoNerdFont-Regular.woff2", "font/woff2"], ["/icons/apple-touch-icon.png", "image/png"], ["/manifest.webmanifest", "application/manifest+json"]]) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200, path)
    assert.ok(res.headers.get("content-type").startsWith(type), path)
  }
})

test("manifest points at icons that exist", async () => {
  const manifest = await (await fetch(base + "/manifest.webmanifest")).json()
  for (const icon of manifest.icons) assert.equal((await fetch(base + icon.src)).status, 200, icon.src)
})

test("/api/state returns the snapshot", async () => {
  const body = await (await fetch(base + "/api/state?refresh")).json()
  assert.equal(body.live.soc, 99)
  assert.equal(body.storage.model, "BYD Battery-Box Premium HV")
  assert.equal(body.pollSeconds, 30)
  assert.equal(body.error, "")
})

test("/healthz", async () => {
  const res = await fetch(base + "/healthz")
  assert.equal(res.status, 200)
})

test("unknown paths and traversal are 404; writes are refused", async () => {
  assert.equal((await fetch(base + "/nope")).status, 404)
  assert.equal((await fetch(base + "/../server/main.js")).status, 404)
  assert.equal((await fetch(base + "/%2e%2e/package.json")).status, 404)
  assert.equal((await fetch(base + "/api/state", { method: "POST" })).status, 405)
})

test("the page is drawn in the Theme its cookie names", async () => {
  const page = async (cookie) => {
    const res = await fetch(base + "/", cookie ? { headers: { cookie } } : {})
    assert.equal(res.headers.get("vary"), "Cookie")
    return res.text()
  }
  const ristretto = await page("other=1; theme=ristretto")
  assert.match(ristretto, /<html lang="en" data-theme="ristretto">/)
  assert.match(ristretto, /<meta name="theme-color" content="#211b1b">/)
  for (const cookie of [undefined, "theme=tokyo-night", "theme=nope", "themes=ristretto"]) {
    const html = await page(cookie)
    assert.doesNotMatch(html, /data-theme/, String(cookie))
    assert.match(html, /<meta name="theme-color" content="#16161e">/, String(cookie))
  }
})

test("every Theme has its colours in the stylesheet", async () => {
  const css = await (await fetch(base + "/style.css")).text()
  for (const theme of THEMES) {
    assert.ok(css.includes(`--page: ${theme.page};`), theme.slug)
    if (theme !== DEFAULT_THEME) assert.ok(css.includes(`[data-theme="${theme.slug}"]`), theme.slug)
  }
})
