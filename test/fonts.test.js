import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import * as Model from "../public/model.js"

// The bundled font is a subset (`just fonts`): Latin plus the ICON_ glyphs in
// model.js. A glyph used anywhere else is missing on devices without the font
// installed, such as phones. Keep these ranges in step with the Justfile.
const LATIN = [[0x20, 0x7e], [0xa0, 0xff], [0xb7, 0xb7], [0x2013, 0x2014], [0x2026, 0x2026]]
const ICONS = new Set(Object.entries(Model).filter(([k]) => k.startsWith("ICON_")).map(([, v]) => v.codePointAt(0)))
const inFont = (cp) => ICONS.has(cp) || LATIN.some(([lo, hi]) => cp >= lo && cp <= hi)

test("every character the page shows is in the bundled font", () => {
  const dir = new URL("../public/", import.meta.url)
  for (const name of readdirSync(dir).filter((n) => /\.(js|html|css)$/.test(n))) {
    readFileSync(new URL(name, dir), "utf8").split("\n").forEach((line, i) => {
      for (const ch of line) {
        const cp = ch.codePointAt(0)
        if (cp < 0x80) continue
        assert.ok(inFont(cp), `${name}:${i + 1} uses U+${cp.toString(16).toUpperCase()} (${ch}), which the font subset lacks: add it to model.js as an ICON_ and run \`just fonts\``)
      }
    })
  }
})
