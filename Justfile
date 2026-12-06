set dotenv-load := false

image := "fronius-web"

# List recipes
default:
    @just --list

# Run locally against the inverter in .env, restarting on changes
dev:
    node --env-file-if-exists=.env --watch server/main.js

# Run locally with canned data: exporting, charging, discharging, importing, backup, no-storage, no-battery, unreachable
dev-mock scenario="exporting":
    FRONIUS_MOCK={{scenario}} node --env-file-if-exists=.env --watch server/main.js

# Run the tests
test:
    node --test

# Build the container image for this machine
build:
    docker build -t {{image}} .

# Start in the background with Docker Compose (reads .env)
up:
    docker compose up -d --build

# Stop and remove the Compose container
down:
    docker compose down

# Follow the container's logs
logs:
    docker compose logs -f

# Regenerate the font subset (Latin plus the icons in public/model.js)
fonts:
    #!/usr/bin/env bash
    set -euo pipefail
    icons=$(node -e 'import("./public/model.js").then(m => console.log(Object.entries(m).filter(([k]) => k.startsWith("ICON_")).map(([, v]) => "U+" + v.codePointAt(0).toString(16).toUpperCase()).join(",")))')
    for weight in Regular Bold; do
      uvx --from 'fonttools[woff]' pyftsubset "/usr/share/fonts/TTF/JetBrainsMonoNerdFont-$weight.ttf" \
        --unicodes="U+0020-007E,U+00A0-00FF,U+00B7,U+2013,U+2014,U+2026,$icons" \
        --layout-features='*' --flavor=woff2 \
        --output-file="public/fonts/JetBrainsMonoNerdFont-$weight.woff2"
    done

# Redraw the app icons in public/icons (needs the font installed and uv)
icons:
    uv run -q scripts/make-icons.py /usr/share/fonts/TTF/JetBrainsMonoNerdFont-Regular.ttf public/icons
