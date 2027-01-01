# Stowbtsy in 3D: the page and the shared town in one Node process on port 3000, health at /healthz.
FROM node:26-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@11.29.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json vite.config.ts index.html ./
COPY public public
COPY src src
COPY server server
RUN pnpm build
# the town's files shrink a lot; packing them here saves doing it for every visitor
RUN find dist -type f \( -name '*.json' -o -name '*.bin' -o -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' \) -exec gzip -9 -k {} +
# the server needs one package and nothing else
RUN mkdir -p /out/node_modules && cp -RL node_modules/ws /out/node_modules/ws

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json ./
COPY --from=build /out/node_modules node_modules
COPY --from=build /app/dist dist
COPY server/node.ts server/room.ts server/onair.ts server/
COPY src/look.ts src/wx.ts src/pow.ts src/tracks.ts src/stations.ts src/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null || exit 1
CMD ["node", "server/node.ts"]
