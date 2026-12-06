// The Themes, shared by the page and the server. The colours themselves live
// in style.css; `page` is repeated here for the browser's theme-color, which
// the server writes into the page before any CSS loads.

export const THEMES = [
  { slug: "tokyo-night", name: "Tokyo Night", page: "#16161e" },
  { slug: "ristretto", name: "Ristretto", page: "#211b1b" },
]

export const DEFAULT_THEME = THEMES[0]

export const COOKIE = "theme"

// 400 days, the most a browser keeps a cookie for.
export const COOKIE_MAX_AGE = 400 * 24 * 60 * 60

// The Theme a Cookie header asks for, or the default if it names none we have.
export function themeFromCookie(header) {
  for (const part of (header || "").split(";")) {
    const [name, value] = part.trim().split("=")
    if (name === COOKIE) return THEMES.find((t) => t.slug === value) || DEFAULT_THEME
  }
  return DEFAULT_THEME
}
