import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { DEFAULT_THEME, themeFromCookie } from "../public/themes.js"

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
}

// Every file under publicDir is read once at startup and served from memory.
// Only those exact paths are ever served, so a request can't reach anything
// else on disk.
export function loadStatic(publicDir) {
  const files = new Map()
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) { walk(path); continue }
      const ext = name.slice(name.lastIndexOf("."))
      if (!TYPES[ext]) continue
      const urlPath = "/" + relative(publicDir, path).split(sep).join("/")
      files.set(urlPath, { type: TYPES[ext], body: readFileSync(path) })
    }
  }
  walk(publicDir)
  files.set("/", files.get("/index.html"))
  return files
}

// The page's poller interval, sent with the state so the page keeps pace with
// the server rather than guessing.
export function createApp({ poller, files, pollSeconds }) {
  return async function handle(req, res) {
    const url = new URL(req.url, "http://localhost")

    if (req.method !== "GET" && req.method !== "HEAD") {
      return send(res, 405, { Allow: "GET, HEAD", "Content-Type": "text/plain" }, "Method not allowed\n", req)
    }

    if (url.pathname === "/healthz") {
      return send(res, 200, { "Content-Type": "text/plain", "Cache-Control": "no-store" }, "ok\n", req)
    }

    if (url.pathname === "/api/state") {
      // ?refresh asks for a fresh Reading (the page's `r` key).
      if (url.searchParams.has("refresh")) await poller.refreshIfOlderThan(2000)
      const body = JSON.stringify({ ...poller.snapshot(), pollSeconds })
      return send(res, 200, { "Content-Type": "application/json", "Cache-Control": "no-store" }, body, req)
    }

    const file = files.get(url.pathname)
    if (!file) return send(res, 404, { "Content-Type": "text/plain" }, "Not found\n", req)
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const body = withTheme(file.body.toString(), themeFromCookie(req.headers.cookie))
      return send(res, 200, { "Content-Type": file.type, "Cache-Control": "no-cache", Vary: "Cookie" }, body, req)
    }
    // Fonts and icons rarely change; the rest is small and revalidated so an
    // upgrade shows up on the next load.
    const cache = file.type === "font/woff2" || file.type === "image/png" ? "public, max-age=604800" : "no-cache"
    return send(res, 200, { "Content-Type": file.type, "Cache-Control": cache }, file.body, req)
  }
}

// The page drawn in the browser's Theme from the first paint: inline scripts
// are blocked, so the page can't pick it up itself before the CSS applies.
export function withTheme(html, theme) {
  if (theme === DEFAULT_THEME) return html
  return html
    .replace('<html lang="en">', `<html lang="en" data-theme="${theme.slug}">`)
    .replace(`<meta name="theme-color" content="${DEFAULT_THEME.page}">`, `<meta name="theme-color" content="${theme.page}">`)
}

function send(res, status, headers, body, req) {
  res.writeHead(status, {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "Content-Length": Buffer.byteLength(body),
    ...headers,
  })
  res.end(req.method === "HEAD" ? undefined : body)
}
