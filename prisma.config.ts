import "dotenv/config";
import { defineConfig } from "prisma/config";

// La estructura de la base se crea con los scripts SQL de /database
// (npm run db:setup). Prisma solo se usa como ORM: el esquema se obtiene con
// "npm run db:pull" y no se generan migraciones.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
