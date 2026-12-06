# syntax=docker/dockerfile:1
FROM node:26-alpine

ENV NODE_ENV=production PORT=8080
WORKDIR /app

# No dependencies to install: the server uses Node's standard library only.
COPY --chown=root:root package.json ./
COPY --chown=root:root server ./server
COPY --chown=root:root public ./public

USER node
EXPOSE 8080

# Reports on the server only, so a flaky inverter doesn't restart the container.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1

CMD ["node", "server/main.js"]
