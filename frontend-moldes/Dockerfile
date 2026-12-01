# Site da Muni Moldes. Construir a partir da pasta frontend-moldes:
#   docker build -t muni-site --build-arg VITE_API_URL=/api frontend-moldes
# VITE_API_URL é gravado no build (o Vite embute no JavaScript):
#   /api                          → API atrás do mesmo endereço, pelo proxy (produção)
#   https://api.munimoldes.com.br → API em outro endereço
#   (vazio)                       → http://<mesmo host>:3333, como no desenvolvimento

# ---- build
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ---- final: arquivos estáticos servidos pelo Caddy
FROM caddy:2.10-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
