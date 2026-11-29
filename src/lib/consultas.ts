import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

/** Filtros ATS comunes al ranking de una vacante y a la búsqueda de talento. */
export interface FiltrosAts {
  q?: string;
  min?: string;
  aptos?: string;
  estado?: string;
  nivel?: string;
  exp?: string;
  comp?: string;
  ciudad?: string;
  disp?: string;
}

const RESULTADOS = ["EN_PROCESO", "PRESELECCIONADO", "SELECCIONADO", "RECHAZADO"];
const DISPONIBILIDADES = ["INMEDIATA", "QUINCE_DIAS", "TREINTA_DIAS", "A_CONVENIR"];

function entero(valor?: string): number | null {
  if (!valor) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

/** Condiciones sobre candidato c / nivel ne (y r para puntaje y estado). */
function condicionesAts(f: FiltrosAts, columnaPuntaje: Prisma.Sql, conEstado: boolean): Prisma.Sql[] {
  const condiciones: Prisma.Sql[] = [];
  const q = f.q?.trim().slice(0, 100);
  if (q) {
    condiciones.push(Prisma.sql`(
      fn_normalizar(c.nombres || ' ' || c.apellidos || ' ' || c.correo) LIKE '%' || fn_normalizar(${q}) || '%'
      OR fn_texto_candidato(c.id_candidato) LIKE '%' || fn_normalizar(${q}) || '%'
      OR EXISTS (SELECT 1 FROM documento_candidato d WHERE d.id_candidato = c.id_candidato
                 AND d.busqueda @@ websearch_to_tsquery('spanish', ${q})))`);
  }
  const min = entero(f.min);
  if (min !== null) condiciones.push(Prisma.sql`${columnaPuntaje} >= ${min}`);
  if (f.aptos === "1") condiciones.push(Prisma.sql`r.cumple_excluyentes`);
  if (conEstado && f.estado && RESULTADOS.includes(f.estado)) condiciones.push(Prisma.sql`r.resultado::text = ${f.estado}`);
  const nivel = entero(f.nivel);
  if (nivel !== null) condiciones.push(Prisma.sql`COALESCE(ne.orden, 0) >= ${nivel}`);
  const exp = entero(f.exp);
  if (exp !== null) condiciones.push(Prisma.sql`c.anios_experiencia >= ${exp}`);
  const comp = entero(f.comp);
  if (comp !== null) {
    condiciones.push(Prisma.sql`EXISTS (SELECT 1 FROM candidato_competencia cc WHERE cc.id_candidato = c.id_candidato AND cc.id_competencia = ${comp})`);
  }
  const ciudad = f.ciudad?.trim().slice(0, 80);
  if (ciudad) condiciones.push(Prisma.sql`fn_normalizar(c.ciudad) LIKE '%' || fn_normalizar(${ciudad}) || '%'`);
  if (f.disp && DISPONIBILIDADES.includes(f.disp)) condiciones.push(Prisma.sql`c.disponibilidad::text = ${f.disp}`);
  return condiciones;
}

export function hayFiltros(f: FiltrosAts): boolean {
  return Object.entries(f).some(([k, v]) => k !== "puesto" && k !== "vacante" && Boolean(v));
}

export interface FilaRanking {
  id_postulacion: number;
  id_candidato: number;
  posicion: number;
  nombre: string;
  correo: string;
  telefono: string | null;
  ciudad: string | null;
  anios_experiencia: number;
  nivel: string | null;
  fecha_postulacion: Date;
  resultado: string;
  puntaje_total: number;
  puntaje_educacion: number | null;
  puntaje_experiencia: number | null;
  puntaje_competencias: number | null;
  puntaje_palabras_clave: number | null;
  puntaje_cuestionario: number | null;
  cumple_excluyentes: boolean;
  motivos_descarte: string | null;
  palabras_encontradas: string | null;
  id_cv: number | null;
}

export async function consultarRanking(idVacante: number, f: FiltrosAts): Promise<FilaRanking[]> {
  const condiciones = [Prisma.sql`r.id_vacante = ${idVacante}`, ...condicionesAts(f, Prisma.sql`r.puntaje_total`, true)];
  return prisma.$queryRaw<FilaRanking[]>`
    SELECT r.id_postulacion, r.id_candidato, r.posicion::int, c.nombres || ' ' || c.apellidos AS nombre, c.correo, c.telefono,
           c.ciudad, c.anios_experiencia::int, ne.nombre AS nivel, r.fecha_postulacion, r.resultado::text,
           r.puntaje_total::float8, r.puntaje_educacion::float8, r.puntaje_experiencia::float8,
           r.puntaje_competencias::float8, r.puntaje_palabras_clave::float8, r.puntaje_cuestionario::float8,
           r.cumple_excluyentes, r.motivos_descarte, r.palabras_encontradas,
           (SELECT d.id_documento FROM documento_candidato d WHERE d.id_candidato = c.id_candidato AND d.tipo_documento = 'CV'
             ORDER BY d.fecha_carga DESC, d.id_documento DESC LIMIT 1) AS id_cv
    FROM vw_ranking_postulacion r
    JOIN candidato c ON c.id_candidato = r.id_candidato
    LEFT JOIN nivel_educativo ne ON ne.id_nivel_educativo = c.id_nivel_educativo
    WHERE ${Prisma.join(condiciones, " AND ")}
    ORDER BY r.posicion, r.puntaje_total DESC`;
}

export interface FilaTalento {
  id_candidato: number;
  posicion: number;
  nombre: string;
  correo: string;
  telefono: string | null;
  ciudad: string | null;
  disponibilidad: string | null;
  anios_experiencia: number;
  nivel: string | null;
  puntaje_total: number;
  puntaje_educacion: number | null;
  puntaje_experiencia: number | null;
  puntaje_competencias: number | null;
  puntaje_palabras_clave: number | null;
  cumple_excluyentes: boolean;
  motivos_descarte: string | null;
  palabras_encontradas: string | null;
  postulado: boolean;
  id_cv: number | null;
}

/** Ranking de TODA la base de candidatos contra un puesto (matriz de talento). */
export async function consultarTalento(idPuesto: number, f: FiltrosAts): Promise<FilaTalento[]> {
  const condiciones = [Prisma.sql`r.id_puesto = ${idPuesto}`, ...condicionesAts(f, Prisma.sql`r.puntaje_total`, false)];
  return prisma.$queryRaw<FilaTalento[]>`
    SELECT r.id_candidato,
           (ROW_NUMBER() OVER (ORDER BY r.cumple_excluyentes DESC, r.puntaje_total DESC, r.id_candidato))::int AS posicion,
           c.nombres || ' ' || c.apellidos AS nombre, c.correo, c.telefono, c.ciudad, c.disponibilidad::text,
           c.anios_experiencia::int, ne.nombre AS nivel,
           r.puntaje_total::float8, r.puntaje_educacion::float8, r.puntaje_experiencia::float8,
           r.puntaje_competencias::float8, r.puntaje_palabras_clave::float8,
           r.cumple_excluyentes, r.motivos_descarte, r.palabras_encontradas,
           EXISTS (SELECT 1 FROM postulacion po JOIN vacante v ON v.id_vacante = po.id_vacante
                   WHERE po.id_candidato = r.id_candidato AND v.id_puesto = r.id_puesto) AS postulado,
           (SELECT d.id_documento FROM documento_candidato d WHERE d.id_candidato = c.id_candidato AND d.tipo_documento = 'CV'
             ORDER BY d.fecha_carga DESC, d.id_documento DESC LIMIT 1) AS id_cv
    FROM vw_puntaje_candidato_puesto r
    JOIN candidato c ON c.id_candidato = r.id_candidato
    LEFT JOIN nivel_educativo ne ON ne.id_nivel_educativo = c.id_nivel_educativo
    WHERE ${Prisma.join(condiciones, " AND ")}
    ORDER BY posicion
    LIMIT 200`;
}

export interface Pesos {
  peso_educacion: number;
  peso_experiencia: number;
  peso_competencias: number;
  peso_palabras_clave: number;
  peso_cuestionario: number;
  personalizado: boolean;
}

export async function pesosDelPuesto(idPuesto: number): Promise<Pesos | null> {
  const [pesos] = await prisma.$queryRaw<Pesos[]>`
    SELECT peso_educacion::float8, peso_experiencia::float8, peso_competencias::float8, peso_palabras_clave::float8,
           peso_cuestionario::float8, personalizado
      FROM vw_pesos_puesto WHERE id_puesto = ${idPuesto}`;
  return pesos ?? null;
}
