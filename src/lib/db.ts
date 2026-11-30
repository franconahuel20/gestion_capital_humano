import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export const ESQUEMA = "gestion_puestos_rnpn";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * GCH_DATABASE_URL tiene prioridad sobre DATABASE_URL. En Vercel se usa ese
 * nombre: un valor editado de DATABASE_URL puede seguir llegando desactualizado
 * a los deploys. En local alcanza con DATABASE_URL.
 */
function cadenaDeConexion(): { variable: string; url: string } {
  for (const variable of ["GCH_DATABASE_URL", "DATABASE_URL"]) {
    const url = process.env[variable]?.trim();
    if (url) return { variable, url };
  }
  throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
}

/** Identifica la credencial en los registros sin revelar la contraseña. */
function huella(url: string): string {
  try {
    const u = new URL(url);
    const clave = decodeURIComponent(u.password);
    const sha = createHash("sha256").update(clave).digest("hex").slice(0, 8);
    return `usuario=${decodeURIComponent(u.username)} servidor=${u.hostname}:${u.port || "5432"} clave=${clave.length} caracteres, sha256 ${sha}`;
  } catch {
    return "cadena de conexión con formato inválido";
  }
}

function crearCliente(): PrismaClient {
  const { variable, url: connectionString } = cadenaDeConexion();
  console.info(`[db] ${variable}: ${huella(connectionString)}`);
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
