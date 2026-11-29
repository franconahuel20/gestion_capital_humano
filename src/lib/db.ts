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

function cliente(): PrismaClient {
  globalForPrisma.prisma ??= crearCliente();
  return globalForPrisma.prisma;
}

/**
 * Cliente de Prisma compartido. Se crea recién en el primer uso, así el build
 * de Next.js (que importa las páginas para analizarlas) no necesita la base.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_objetivo, propiedad) {
    const instancia = cliente();
    const valor = Reflect.get(instancia, propiedad, instancia);
    return typeof valor === "function" ? valor.bind(instancia) : valor;
  },
});
