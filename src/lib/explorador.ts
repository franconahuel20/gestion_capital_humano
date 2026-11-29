import { prisma, ESQUEMA } from "@/lib/db";

/**
 * Acceso genérico a las tablas y vistas del esquema para el Explorador de datos.
 * Los nombres de tablas y columnas salen SIEMPRE del catálogo de PostgreSQL
 * (lista blanca) y los valores viajan como parámetros con conversión explícita.
 */

/** Tablas de seguridad: solo se leen aquí; se administran desde su módulo. */
export const TABLAS_SOLO_LECTURA = new Set([
  "usuario",
  "rol",
  "usuario_rol",
  "modulo",
  "permiso",
  "rol_permiso",
  "usuario_permiso",
  "sesion_usuario",
  "auditoria",
]);

/** Columnas que nunca se muestran. */
const COLUMNAS_OCULTAS = new Set(["hash_contrasena"]);

export interface ObjetoEsquema {
  nombre: string;
  tipo: "TABLA" | "VISTA";
  comentario: string | null;
  filas: number;
}

export interface Columna {
  nombre: string;
  tipo: string; // format_type, ej. "character varying(80)", "numeric(12,2)", "tipo_unidad_enum"
  categoria: "texto" | "numero" | "booleano" | "fecha" | "fechahora" | "enum" | "binario" | "busqueda" | "json" | "otro";
  nulo: boolean;
  conDefecto: boolean;
  identidad: boolean;
  generada: boolean;
  esPk: boolean;
  valoresEnum: string[];
  comentario: string | null;
  referencia: string | null; // "tabla.columna" si es FK
}

export interface MetaTabla {
  nombre: string;
  tipo: "TABLA" | "VISTA";
  comentario: string | null;
  columnas: Columna[];
  pk: string[];
}

export const ident = (nombre: string) => `"${nombre.replace(/"/g, '""')}"`;

export async function listarObjetos(): Promise<ObjetoEsquema[]> {
  return prisma.$queryRaw<ObjetoEsquema[]>`
    SELECT c.relname AS nombre,
           CASE WHEN c.relkind = 'v' THEN 'VISTA' ELSE 'TABLA' END AS tipo,
           obj_description(c.oid, 'pg_class') AS comentario,
           CASE WHEN c.relkind = 'r' THEN GREATEST(c.reltuples, 0)::int ELSE 0 END AS filas
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ${ESQUEMA} AND c.relkind IN ('r', 'v')
    ORDER BY c.relkind, c.relname`;
}

function categoria(tipo: string, esEnum: boolean): Columna["categoria"] {
  if (esEnum) return "enum";
  if (tipo === "bytea") return "binario";
  if (tipo === "tsvector") return "busqueda";
  if (tipo === "boolean") return "booleano";
  if (tipo === "date") return "fecha";
  if (tipo.startsWith("timestamp")) return "fechahora";
  if (/^(smallint|integer|bigint|numeric|real|double precision)/.test(tipo)) return "numero";
  if (tipo.startsWith("json")) return "json";
  if (/^(character|text|uuid)/.test(tipo)) return "texto";
  return "otro";
}

export async function metaTabla(nombre: string): Promise<MetaTabla | null> {
  const [objeto] = await prisma.$queryRaw<{ oid: number; tipo: "TABLA" | "VISTA"; comentario: string | null }[]>`
    SELECT c.oid::int AS oid, CASE WHEN c.relkind = 'v' THEN 'VISTA' ELSE 'TABLA' END AS tipo,
           obj_description(c.oid, 'pg_class') AS comentario
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ${ESQUEMA} AND c.relname = ${nombre} AND c.relkind IN ('r', 'v')`;
  if (!objeto) return null;

  const filas = await prisma.$queryRaw<
    {
      nombre: string;
      tipo: string;
      nulo: boolean;
      con_defecto: boolean;
      identidad: boolean;
      generada: boolean;
      es_pk: boolean;
      es_enum: boolean;
      valores_enum: string[] | null;
      comentario: string | null;
      referencia: string | null;
    }[]
  >`
    SELECT a.attname AS nombre,
           format_type(a.atttypid, a.atttypmod) AS tipo,
           NOT a.attnotnull AS nulo,
           a.atthasdef AS con_defecto,
           a.attidentity <> '' AS identidad,
           a.attgenerated <> '' AS generada,
           EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = a.attrelid AND i.indisprimary AND a.attnum = ANY (i.indkey)) AS es_pk,
           t.typtype = 'e' AS es_enum,
           (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = t.oid) AS valores_enum,
           col_description(a.attrelid, a.attnum) AS comentario,
           (SELECT rc.relname || '.' || ra.attname
              FROM pg_constraint k
              JOIN pg_class rc ON rc.oid = k.confrelid
              JOIN pg_attribute ra ON ra.attrelid = k.confrelid AND ra.attnum = k.confkey[1]
             WHERE k.conrelid = a.attrelid AND k.contype = 'f' AND k.conkey = ARRAY[a.attnum]
             LIMIT 1) AS referencia
    FROM pg_attribute a
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE a.attrelid = ${objeto.oid}::oid AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY a.attnum`;

  const columnas: Columna[] = filas
    .filter((c) => !COLUMNAS_OCULTAS.has(c.nombre))
    .map((c) => ({
      nombre: c.nombre,
      tipo: c.tipo,
      categoria: categoria(c.tipo, c.es_enum),
      nulo: c.nulo,
      conDefecto: c.con_defecto,
      identidad: c.identidad,
      generada: c.generada,
      esPk: c.es_pk,
      valoresEnum: c.valores_enum ?? [],
      comentario: c.comentario,
      referencia: c.referencia,
    }));
  return { nombre, tipo: objeto.tipo, comentario: objeto.comentario, columnas, pk: columnas.filter((c) => c.esPk).map((c) => c.nombre) };
}

/** Expresión de lectura: todo se devuelve como texto; binarios y vectores se resumen. */
function expresionLectura(c: Columna): string {
  if (c.categoria === "binario") return `'[archivo de ' || octet_length(${ident(c.nombre)}) || ' bytes]' AS ${ident(c.nombre)}`;
  if (c.categoria === "busqueda") return `'(índice de búsqueda)' AS ${ident(c.nombre)}`;
  if (c.categoria === "fechahora") return `to_char(${ident(c.nombre)}, 'YYYY-MM-DD HH24:MI:SS') AS ${ident(c.nombre)}`;
  return `${ident(c.nombre)}::text AS ${ident(c.nombre)}`;
}

export interface OpcionesLectura {
  pagina: number;
  porPagina: number;
  columnaFiltro?: string;
  valorFiltro?: string;
  orden?: string;
  descendente?: boolean;
}

export async function leerFilas(meta: MetaTabla, o: OpcionesLectura): Promise<{ filas: Record<string, string | null>[]; total: number }> {
  const parametros: unknown[] = [];
  let donde = "";
  const filtro = meta.columnas.find((c) => c.nombre === o.columnaFiltro);
  if (filtro && o.valorFiltro) {
    parametros.push(`%${o.valorFiltro}%`);
    donde = `WHERE ${ident(filtro.nombre)}::text ILIKE $1`;
  }
  const columnaOrden = meta.columnas.find((c) => c.nombre === o.orden && !["binario", "busqueda"].includes(c.categoria));
  const orden = columnaOrden
    ? `${ident(columnaOrden.nombre)} ${o.descendente ? "DESC" : "ASC"} NULLS LAST`
    : meta.pk.length
      ? meta.pk.map(ident).join(", ")
      : "1";
  const tabla = `${ident(ESQUEMA)}.${ident(meta.nombre)}`;

  const [{ total }] = await prisma.$queryRawUnsafe<{ total: number }[]>(`SELECT count(*)::int AS total FROM ${tabla} ${donde}`, ...parametros);
  const filas = await prisma.$queryRawUnsafe<Record<string, string | null>[]>(
    `SELECT ${meta.columnas.map(expresionLectura).join(", ")} FROM ${tabla} ${donde} ORDER BY ${orden}
     LIMIT ${Math.trunc(o.porPagina)} OFFSET ${Math.trunc((o.pagina - 1) * o.porPagina)}`,
    ...parametros,
  );
  return { filas, total };
}

export async function leerFila(meta: MetaTabla, pk: Record<string, string>): Promise<Record<string, string | null> | null> {
  const { donde, parametros } = condicionPk(meta, pk, 0);
  const filas = await prisma.$queryRawUnsafe<Record<string, string | null>[]>(
    `SELECT ${meta.columnas.map(expresionLectura).join(", ")} FROM ${ident(ESQUEMA)}.${ident(meta.nombre)} WHERE ${donde}`,
    ...parametros,
  );
  return filas[0] ?? null;
}

function condicionPk(meta: MetaTabla, pk: Record<string, string>, desplazamiento: number) {
  if (meta.pk.length === 0) throw new Error("La tabla no tiene clave primaria.");
  const parametros: unknown[] = [];
  const partes = meta.pk.map((nombre) => {
    const col = meta.columnas.find((c) => c.nombre === nombre)!;
    if (pk[nombre] === undefined) throw new Error(`Falta el valor de la clave ${nombre}.`);
    parametros.push(pk[nombre]);
    return `${ident(nombre)} = $${desplazamiento + parametros.length}::${col.tipo}`;
  });
  return { donde: partes.join(" AND "), parametros };
}

/** Columnas que se pueden escribir desde el formulario. */
export function columnasEditables(meta: MetaTabla): Columna[] {
  return meta.columnas.filter((c) => !c.generada && !["binario", "busqueda"].includes(c.categoria));
}

export async function insertarFila(meta: MetaTabla, valores: Record<string, string>): Promise<Record<string, string>> {
  const columnas = columnasEditables(meta).filter((c) => (valores[c.nombre] ?? "") !== "");
  const tabla = `${ident(ESQUEMA)}.${ident(meta.nombre)}`;
  const sql = columnas.length
    ? `INSERT INTO ${tabla} (${columnas.map((c) => ident(c.nombre)).join(", ")})
       VALUES (${columnas.map((c, i) => `$${i + 1}::${c.tipo}`).join(", ")})
       RETURNING ${meta.pk.length ? meta.pk.map((n) => `${ident(n)}::text AS ${ident(n)}`).join(", ") : "1 AS ok"}`
    : `INSERT INTO ${tabla} DEFAULT VALUES RETURNING ${meta.pk.map((n) => `${ident(n)}::text AS ${ident(n)}`).join(", ")}`;
  const [fila] = await prisma.$queryRawUnsafe<Record<string, string>[]>(sql, ...columnas.map((c) => valores[c.nombre]));
  return fila;
}

export async function actualizarFila(meta: MetaTabla, pk: Record<string, string>, valores: Record<string, string>): Promise<void> {
  const columnas = columnasEditables(meta).filter((c) => !c.identidad && c.nombre in valores);
  if (columnas.length === 0) return;
  const parametros = columnas.map((c) => (valores[c.nombre] === "" ? null : valores[c.nombre]));
  const asignaciones = columnas.map((c, i) => `${ident(c.nombre)} = $${i + 1}::${c.tipo}`).join(", ");
  const { donde, parametros: pkParams } = condicionPk(meta, pk, parametros.length);
  await prisma.$executeRawUnsafe(`UPDATE ${ident(ESQUEMA)}.${ident(meta.nombre)} SET ${asignaciones} WHERE ${donde}`, ...parametros, ...pkParams);
}

export async function eliminarFila(meta: MetaTabla, pk: Record<string, string>): Promise<number> {
  const { donde, parametros } = condicionPk(meta, pk, 0);
  return prisma.$executeRawUnsafe(`DELETE FROM ${ident(ESQUEMA)}.${ident(meta.nombre)} WHERE ${donde}`, ...parametros);
}

/** Traduce el error de PostgreSQL (CHECK, FK, UNIQUE, trigger 45000) a un mensaje legible. */
export function mensajeErrorBd(error: unknown): string {
  const texto = error instanceof Error ? error.message : String(error);
  const codigo = /Code:\s*`([^`]+)`/.exec(texto)?.[1];
  const original =
    /Message:\s*`([^`]+)`/.exec(texto)?.[1] ??
    /originalMessage["']?:\s*["']([^"']+)/.exec(texto)?.[1] ??
    /ERROR:\s*([^\n]+)/.exec(texto)?.[1] ??
    texto.split("\n").filter(Boolean).pop() ??
    texto;
  return `La base de datos rechazó la operación: ${original}${codigo ? ` (código ${codigo})` : ""}`.slice(0, 400);
}
