import { test } from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_THEME, themeFromCookie } from "../public/themes.js"

test("themeFromCookie reads the theme cookie, falling back to Tokyo Night", () => {
  assert.equal(DEFAULT_THEME.slug, "tokyo-night")
  assert.equal(themeFromCookie("theme=ristretto").slug, "ristretto")
  assert.equal(themeFromCookie("a=b;  theme=ristretto; c=d").slug, "ristretto")
  assert.equal(themeFromCookie("theme=tokyo-night").slug, "tokyo-night")
  assert.equal(themeFromCookie("theme=solarized"), DEFAULT_THEME)
  assert.equal(themeFromCookie("mytheme=ristretto"), DEFAULT_THEME)
  assert.equal(themeFromCookie(""), DEFAULT_THEME)
  assert.equal(themeFromCookie(undefined), DEFAULT_THEME)
})
