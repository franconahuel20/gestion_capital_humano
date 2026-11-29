"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { recalcularPuesto } from "@/lib/ats";
import { verificarPermisoAccion } from "@/lib/auth/session";
import type { EstadoAccion } from "@/components/formulario";

const CRITERIOS = ["EDUCACION", "EXPERIENCIA", "COMPETENCIAS", "PALABRAS_CLAVE", "CUESTIONARIO"] as const;

async function despues(idPuesto: number, usuarioId: number, accion: string, detalle: Record<string, unknown>) {
  const n = await recalcularPuesto(idPuesto);
  await auditar({ usuarioId, accion, entidad: "puesto", idEntidad: idPuesto, detalle: { ...detalle, postulacionesRecalculadas: n } as never });
  revalidatePath(`/app/puestos/${idPuesto}`);
  return n;
}

function errorBd(error: unknown): string {
  const mensaje = error instanceof Error ? error.message : String(error);
  if (mensaje.includes("uq_palabra_clave")) return "Ese término ya está cargado para el puesto.";
  if (mensaje.includes("supera el 100%")) return "La suma de pesos de los criterios supera el 100%.";
  return "No se pudo guardar. Revisá los datos.";
}

export async function guardarPalabraClave(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const idPuesto = Number(formData.get("idPuesto"));
  const termino = String(formData.get("termino") ?? "").trim();
  const sinonimos = String(formData.get("sinonimos") ?? "").trim();
  const peso = Number(formData.get("peso"));
  const excluyente = formData.get("excluyente") === "on";
  if (termino.length < 2 || termino.length > 80) return { error: "El término debe tener entre 2 y 80 caracteres." };
  if (sinonimos.length > 300) return { error: "Los sinónimos no pueden superar los 300 caracteres." };
  if (!(peso >= 1 && peso <= 10)) return { error: "El peso debe estar entre 1 y 10." };

  try {
    await prisma.palabra_clave_puesto.create({
      data: { id_puesto: idPuesto, termino, sinonimos: sinonimos || null, peso, es_excluyente: excluyente },
    });
  } catch (error) {
    return { error: errorBd(error) };
  }
  const n = await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { palabraClave: termino, peso, excluyente });
  return { ok: `Palabra clave agregada. ${n} postulación(es) recalculadas.`, ts: Date.now() };
}

export async function eliminarPalabraClave(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idPalabraClave"));
  const palabra = await prisma.palabra_clave_puesto.delete({ where: { id_palabra_clave: id } }).catch(() => null);
  if (!palabra) return { error: "La palabra clave no existe." };
  await despues(palabra.id_puesto, usuario.id, "CONFIGURAR_ATS", { palabraClaveEliminada: palabra.termino });
  return { ok: "Palabra clave eliminada.", ts: Date.now() };
}

export async function guardarPesos(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const idPuesto = Number(formData.get("idPuesto"));

  if (formData.get("restablecer") === "1") {
    await prisma.criterio_ponderacion.deleteMany({ where: { id_puesto: idPuesto } });
    await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { pesos: "por defecto" });
    return { ok: "Se restablecieron los pesos por defecto (20/25/30/15/10).", ts: Date.now() };
  }

  const pesos = CRITERIOS.map((c) => ({ criterio: c, peso: Number(formData.get(c)) }));
  if (pesos.some((p) => !(p.peso >= 0 && p.peso <= 100))) return { error: "Cada peso debe estar entre 0 y 100." };
  const suma = pesos.reduce((s, p) => s + p.peso, 0);
  if (Math.abs(suma - 100) > 0.001) return { error: `Los pesos deben sumar 100% (ahora suman ${suma}%).` };

  try {
    await prisma.$transaction([
      prisma.criterio_ponderacion.deleteMany({ where: { id_puesto: idPuesto } }),
      prisma.criterio_ponderacion.createMany({ data: pesos.map((p) => ({ id_puesto: idPuesto, criterio: p.criterio, peso: p.peso })) }),
    ]);
  } catch (error) {
    return { error: errorBd(error) };
  }
  const n = await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { pesos: Object.fromEntries(pesos.map((p) => [p.criterio, p.peso])) });
  return { ok: `Pesos guardados. ${n} postulación(es) recalculadas.`, ts: Date.now() };
}

export async function guardarCompetenciaPuesto(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const idPuesto = Number(formData.get("idPuesto"));
  const idCompetencia = Number(formData.get("idCompetencia"));
  const nivel = Number(formData.get("nivel"));
  const indispensable = formData.get("indispensable") === "on";
  if (!idCompetencia) return { error: "Elegí una competencia." };
  if (!(nivel >= 1 && nivel <= 5)) return { error: "El nivel requerido debe estar entre 1 y 5." };

  await prisma.puesto_competencia.upsert({
    where: { id_puesto_id_competencia: { id_puesto: idPuesto, id_competencia: idCompetencia } },
    create: { id_puesto: idPuesto, id_competencia: idCompetencia, nivel_requerido: nivel, es_indispensable: indispensable },
    update: { nivel_requerido: nivel, es_indispensable: indispensable },
  });
  const n = await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { competencia: idCompetencia, nivel, indispensable });
  return { ok: `Competencia guardada. ${n} postulación(es) recalculadas.`, ts: Date.now() };
}

export async function quitarCompetenciaPuesto(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const idPuesto = Number(formData.get("idPuesto"));
  const idCompetencia = Number(formData.get("idCompetencia"));
  await prisma.puesto_competencia.deleteMany({ where: { id_puesto: idPuesto, id_competencia: idCompetencia } });
  await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { competenciaQuitada: idCompetencia });
  return { ok: "Competencia quitada del perfil.", ts: Date.now() };
}

export async function guardarRequisitos(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("puestos.configurar_ats");
  if ("error" in usuario) return usuario;
  const idPuesto = Number(formData.get("idPuesto"));
  const idNivel = Number(formData.get("idNivelEducativo")) || null;
  const descripcionEdu = String(formData.get("descripcionEducacion") ?? "").trim();
  const obligatorio = formData.get("obligatorio") === "on";
  const anios = Number(formData.get("aniosMinimos"));
  const descripcionExp = String(formData.get("descripcionExperiencia") ?? "").trim();
  if (!(anios >= 0 && anios <= 40)) return { error: "Los años mínimos deben estar entre 0 y 40." };
  if (idNivel && (descripcionEdu.length < 3 || descripcionEdu.length > 300)) return { error: "Describí el requisito educativo (3 a 300 caracteres)." };
  if (descripcionExp.length > 300) return { error: "La descripción de experiencia no puede superar los 300 caracteres." };

  await prisma.$transaction(async (tx) => {
    await tx.requisito_educacion.deleteMany({ where: { id_puesto: idPuesto } });
    if (idNivel) {
      await tx.requisito_educacion.create({ data: { id_puesto: idPuesto, id_nivel_educativo: idNivel, descripcion: descripcionEdu, es_obligatorio: obligatorio } });
    }
    await tx.requisito_experiencia.deleteMany({ where: { id_puesto: idPuesto } });
    await tx.requisito_experiencia.create({
      data: { id_puesto: idPuesto, anios_minimos: anios, descripcion: descripcionExp || (anios === 0 ? "No se requiere experiencia previa." : `${anios} año(s) de experiencia en puestos similares.`) },
    });
  });
  const n = await despues(idPuesto, usuario.id, "CONFIGURAR_ATS", { idNivel, obligatorio, anios });
  return { ok: `Requisitos guardados. ${n} postulación(es) recalculadas.`, ts: Date.now() };
}
