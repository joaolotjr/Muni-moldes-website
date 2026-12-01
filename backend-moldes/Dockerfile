# API da Muni Moldes. Construir a partir da pasta backend-moldes:
#   docker build -t muni-api backend-moldes
# A arquitetura da imagem é a da máquina que constrói (ARM64 no Pi, x86-64 na
# maioria dos servidores); para outra, use docker buildx --platform.
# Configuração só por variáveis de ambiente (ver .env.example): o .env não entra na imagem.

# ---- build: compila o TypeScript e deixa só as dependências de produção
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# ---- final
FROM node:26-slim
ENV NODE_ENV=production \
    PORT=3333
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# Fotos, quando não há S3 configurado. Monte um volume aqui para não perdê-las.
RUN mkdir -p uploads && chown node:node uploads
USER node
EXPOSE 3333
# /health confere a API e o banco. A imagem slim não tem curl: usa o próprio Node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
# As migrações pendentes rodam ao iniciar (DB_MIGRATIONS_RUN=true, o padrão).
CMD ["node", "dist/main.js"]
