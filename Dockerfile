# syntax=docker/dockerfile:1
# Imagen de producción de GCH Talento (Next.js standalone + script de base de datos)

FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# 1) Dependencias completas para compilar
FROM base AS dependencias
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 2) Compilación: cliente de Prisma + build de Next.js (salida standalone)
FROM base AS compilacion
COPY --from=dependencias /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3) Dependencias mínimas del script que prepara la base de datos
FROM base AS dependencias-setup
WORKDIR /setup
COPY scripts/setup/package.json scripts/setup/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# 4) Imagen final: solo lo necesario para ejecutar, con usuario sin privilegios
FROM base AS ejecucion
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs

COPY --from=compilacion --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=compilacion --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=compilacion --chown=nextjs:nodejs /app/public ./public
COPY --chown=nextjs:nodejs database ./database
COPY --chown=nextjs:nodejs scripts/setup/db-setup.mjs ./scripts/setup/db-setup.mjs
COPY --from=dependencias-setup --chown=nextjs:nodejs /setup/node_modules ./scripts/setup/node_modules
COPY --chown=nextjs:nodejs docker/entrypoint.sh ./entrypoint.sh

USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/login > /dev/null || exit 1

ENTRYPOINT ["sh", "./entrypoint.sh"]
