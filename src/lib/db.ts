import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export const ESQUEMA = "gestion_puestos_rnpn";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function crearCliente(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
  }
  const adapter = new PrismaPg(
    {
      connectionString,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      // search_path: las consultas SQL directas (vistas y funciones) usan el esquema
      // del modelo. TimeZone UTC: todas las fechas se guardan y leen en UTC.
      options: `-c search_path=${ESQUEMA},public -c TimeZone=UTC`,
    },
    { schema: ESQUEMA },
  );
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? crearCliente();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
