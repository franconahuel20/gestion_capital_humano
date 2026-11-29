#!/bin/sh
# Prepara la base (crea el esquema la primera vez y el superusuario) y arranca Next.js.
set -e

node scripts/setup/db-setup.mjs

echo "[app] Iniciando GCH Talento en el puerto ${PORT:-3000}…"
exec node server.js
