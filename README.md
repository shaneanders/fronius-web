# Fronius web

A web page showing live stats from a Fronius inverter on your local network:
battery charge, solar, battery, home and grid power, stored energy, battery
temperature, and an estimate of when the battery will be full or reach its
reserve.

<p>
  <img src="docs/screenshot-tokyo-night.png" alt="The page in the Tokyo Night theme: 48% charge, discharging 1.24 kW, empty in 6h 25m, with power flow and battery details" width="49%">
  <img src="docs/screenshot-ristretto.png" alt="The same page in the Ristretto theme" width="49%">
</p>

It is **read-only**. The server sends only `GET` requests to the inverter's
Solar API and cannot change any inverter setting. The page has no login: run it
only on a network you trust.

## Requirements

- A Fronius inverter with the **Solar API** enabled (**Communication → Solar
  API** in the inverter's web interface), reachable over plain HTTP from the
  host. It has been used with a Primo GEN24 Plus with a battery.
- To run it: Docker with Compose, on an amd64 host.
- To develop: Node 22 or later and [just](https://just.systems).

## Run it

```bash
cp .env.example .env     # then set FRONIUS_HOST
just up                  # docker compose up -d --build
```

Open `http://<host>:8080`. `just logs` follows the logs and `just down` stops it.

Or without Compose:

```bash
docker run -d --name fronius-web --restart unless-stopped -p 8080:8080 \
  -e FRONIUS_HOST=192.168.1.50 -e FRONIUS_RESERVE_PERCENT=5 \
  ghcr.io/shaneanders/fronius-web:latest
```

## Settings

All settings come from environment variables (`.env` for both `just dev` and
Compose). The page's settings (the gear) only choose its Theme, so nobody on the
network can change these.

| Variable | Default | Meaning |
|---|---|---|
| `FRONIUS_HOST` | none | Inverter IP or hostname, optionally with `:port` |
| `FRONIUS_RESERVE_PERCENT` | `0` | Battery minimum charge set on the inverter. The discharge estimate counts down to it |
| `FRONIUS_POLL_SECONDS` | `30` | How often to poll the inverter (minimum 5) |
| `PORT` | `8080` | Port the page is served on |
| `FRONIUS_MOCK` | none | Serve a canned scenario instead of asking an inverter (development) |

## Using the page

It refreshes itself every poll interval, and with a fresh reading whenever it
is loaded or comes back into view. Tap the percentage (or press `r`) for a fresh
reading now. The tab title and icon show the charge.

The gear (or `s`) opens the settings, where you choose the Theme: Tokyo Night
(the default) or Omarchy's Ristretto. The choice is kept in a cookie, so each
browser remembers its own. `Esc` goes back.

On an iPhone, open it in Safari and use **Share → Add to Home Screen**: it gets
the battery icon and opens full screen like an app. Android's **Install app**
works the same way.

## How it works

The server polls two Solar API v1 endpoints and keeps the latest reading:

- `/solar_api/v1/GetPowerFlowRealtimeData.fcgi` for power flow and battery charge
- `/solar_api/v1/GetStorageRealtimeData.cgi?Scope=System` for capacity,
  temperature and battery model (optional; the page works without it)

The page asks the server, never the inverter, so the inverter is polled once per
interval however many browsers are open. The time estimate uses battery power
averaged over the last five minutes, so it doesn't jump with every kettle or
passing cloud.

| Path | |
|---|---|
| `/` | The page |
| `/api/state` | The current snapshot as JSON (`?refresh` for a fresh reading) |
| `/healthz` | `200` while the server is up, whether or not the inverter answers |

There are no runtime dependencies: the server uses only Node's standard library,
and the page is plain HTML, CSS and ES modules with no build step.
`public/model.js` is the widget's `Model.js` as an ES module, shared by the
server and the page.

## Development

```bash
just dev                    # against the inverter in .env, restarting on changes
just dev-mock               # canned data, no inverter needed
just dev-mock discharging   # also: exporting, charging, importing, backup,
                            #       no-storage, no-battery, unreachable
just test
just build                  # docker image for this machine
```

The icons are Nerd Font glyphs. `public/fonts/` holds JetBrainsMono Nerd Font
subset to Latin plus the icons in `public/model.js`, so the page looks the same
on devices without the font. After adding an icon, run `just fonts` (needs the
font installed and `uv`). `just icons` redraws the home screen and tab icons in
`public/icons/` the same way.

## Release

CI runs the tests and a Docker build on every push and pull request. To release,
bump `version` in `package.json`, commit, and push a matching tag
(`git tag v1.0.1 && git push --tags`). The release workflow publishes
`ghcr.io/shaneanders/fronius-web` for linux/amd64, and fails if the tag and
version disagree.

## License

[MIT](LICENSE). The bundled font is under the [SIL Open Font License](public/fonts/OFL.txt).
