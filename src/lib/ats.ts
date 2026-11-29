import { prisma } from "@/lib/db";

/** Recalcula y guarda el puntaje ATS de una postulación. Devuelve el total (0-100). */
export async function recalcularPostulacion(idPostulacion: number): Promise<number> {
  const [fila] = await prisma.$queryRaw<{ total: number | null }[]>`
    SELECT fn_recalcular_postulacion(${idPostulacion}::int)::float8 AS total`;
  return fila?.total ?? 0;
}

export async function recalcularVacante(idVacante: number): Promise<number> {
  const [fila] = await prisma.$queryRaw<{ n: number }[]>`SELECT fn_recalcular_vacante(${idVacante}::int) AS n`;
  return fila?.n ?? 0;
}

export async function recalcularCandidato(idCandidato: number): Promise<void> {
  const postulaciones = await prisma.postulacion.findMany({
    where: { id_candidato: idCandidato },
    select: { id_postulacion: true },
  });
  for (const p of postulaciones) await recalcularPostulacion(p.id_postulacion);
}

export async function recalcularPuesto(idPuesto: number): Promise<number> {
  const vacantes = await prisma.vacante.findMany({ where: { id_puesto: idPuesto }, select: { id_vacante: true } });
  let total = 0;
  for (const v of vacantes) total += await recalcularVacante(v.id_vacante);
  return total;
}

export async function recalcularTodas(): Promise<number> {
  const [fila] = await prisma.$queryRaw<{ n: number }[]>`SELECT fn_recalcular_todas() AS n`;
  return fila?.n ?? 0;
}

export const ETIQUETA_CRITERIO = {
  EDUCACION: "Educación",
  EXPERIENCIA: "Experiencia",
  COMPETENCIAS: "Competencias",
  PALABRAS_CLAVE: "Palabras clave",
  CUESTIONARIO: "Cuestionario",
} as const;

export const PESOS_POR_DEFECTO = {
  EDUCACION: 20,
  EXPERIENCIA: 25,
  COMPETENCIAS: 30,
  PALABRAS_CLAVE: 15,
  CUESTIONARIO: 10,
} as const;
