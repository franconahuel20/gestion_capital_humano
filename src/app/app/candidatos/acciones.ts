"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { recalcularCandidato, recalcularPostulacion } from "@/lib/ats";
import { verificarPermisoAccion } from "@/lib/auth/session";
import { DISPONIBILIDADES, primerError } from "@/lib/validacion";
import type { EstadoAccion } from "@/components/formulario";

const opcional = <T extends z.ZodType>(e: T) => z.preprocess((v) => (v === "" || v === null ? undefined : v), e.optional());

const esquemaCandidato = z.object({
  nombres: z.string().trim().min(2, "Ingresá los nombres.").max(80),
  apellidos: z.string().trim().min(2, "Ingresá los apellidos.").max(80),
  correo: z.email("Correo inválido.").max(120).transform((v) => v.toLowerCase()),
  documento: opcional(z.string().trim().max(20)),
  telefono: opcional(z.string().trim().max(25)),
  ciudad: opcional(z.string().trim().max(80)),
  fechaNacimiento: opcional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  linkedin: opcional(z.url("URL de LinkedIn inválida.").max(200)),
  idNivelEducativo: opcional(z.coerce.number().int().positive()),
  aniosExperiencia: z.coerce.number().int().min(0, "Los años no pueden ser negativos.").max(40),
  expectativaSalarial: opcional(z.coerce.number().positive().max(9_999_999)),
  disponibilidad: opcional(z.enum(DISPONIBILIDADES)),
  resumen: opcional(z.string().trim().max(2000)),
  acepta: z.boolean(),
});

export async function guardarCandidato(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const id = Number(formData.get("idCandidato")) || null;
  const usuario = await verificarPermisoAccion(id ? "candidatos.editar" : "candidatos.crear");
  if ("error" in usuario) return usuario;

  const v = esquemaCandidato.safeParse({
    ...Object.fromEntries(formData.entries()),
    acepta: formData.get("acepta") === "on",
  });
  if (!v.success) return { error: primerError(v.error) };
  const d = v.data;

  const duplicado = await prisma.candidato.findFirst({
    where: {
      id_candidato: id ? { not: id } : undefined,
      OR: [{ correo: d.correo }, ...(d.documento ? [{ documento_identidad: d.documento }] : [])],
    },
  });
  if (duplicado) return { error: "Ya existe otro candidato con ese correo o documento." };

  const datos = {
    nombres: d.nombres,
    apellidos: d.apellidos,
    correo: d.correo,
    documento_identidad: d.documento ?? null,
    telefono: d.telefono ?? null,
    ciudad: d.ciudad ?? null,
    fecha_nacimiento: d.fechaNacimiento ? new Date(`${d.fechaNacimiento}T00:00:00Z`) : null,
    linkedin_url: d.linkedin ?? null,
    id_nivel_educativo: d.idNivelEducativo ?? null,
    anios_experiencia: d.aniosExperiencia,
    expectativa_salarial: d.expectativaSalarial ?? null,
    disponibilidad: d.disponibilidad ?? null,
    resumen_profesional: d.resumen ?? null,
    acepta_tratamiento_datos: d.acepta,
  };

  const candidato = id
    ? await prisma.candidato.update({ where: { id_candidato: id }, data: datos })
    : await prisma.candidato.create({ data: { ...datos, origen: "CARGA_INTERNA" } });
  await recalcularCandidato(candidato.id_candidato);
  await auditar({ usuarioId: usuario.id, accion: id ? "EDITAR_CANDIDATO" : "CREAR_CANDIDATO", entidad: "candidato", idEntidad: candidato.id_candidato });
  revalidatePath("/app/candidatos");
  redirect(`/app/candidatos/${candidato.id_candidato}`);
}

export async function guardarCompetenciaCandidato(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("candidatos.editar");
  if ("error" in usuario) return usuario;
  const idCandidato = Number(formData.get("idCandidato"));
  const idCompetencia = Number(formData.get("idCompetencia"));
  const nivel = Number(formData.get("nivel"));
  if (!idCompetencia) return { error: "Elegí una competencia." };
  if (!(nivel >= 1 && nivel <= 5)) return { error: "El nivel debe estar entre 1 y 5." };

  await prisma.candidato_competencia.upsert({
    where: { id_candidato_id_competencia: { id_candidato: idCandidato, id_competencia: idCompetencia } },
    create: { id_candidato: idCandidato, id_competencia: idCompetencia, nivel, origen: "EVALUADA" },
    update: { nivel, origen: "EVALUADA" },
  });
  await recalcularCandidato(idCandidato);
  await auditar({ usuarioId: usuario.id, accion: "EVALUAR_COMPETENCIA", entidad: "candidato", idEntidad: idCandidato, detalle: { idCompetencia, nivel } });
  revalidatePath(`/app/candidatos/${idCandidato}`);
  return { ok: "Competencia evaluada; puntajes recalculados.", ts: Date.now() };
}

export async function quitarCompetenciaCandidato(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("candidatos.editar");
  if ("error" in usuario) return usuario;
  const idCandidato = Number(formData.get("idCandidato"));
  const idCompetencia = Number(formData.get("idCompetencia"));
  await prisma.candidato_competencia.deleteMany({ where: { id_candidato: idCandidato, id_competencia: idCompetencia } });
  await recalcularCandidato(idCandidato);
  revalidatePath(`/app/candidatos/${idCandidato}`);
  return { ok: "Competencia quitada.", ts: Date.now() };
}

export async function postularCandidato(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("candidatos.editar");
  if ("error" in usuario) return usuario;
  const idCandidato = Number(formData.get("idCandidato"));
  const idVacante = Number(formData.get("idVacante"));
  if (!idVacante) return { error: "Elegí una vacante." };

  const vacante = await prisma.vacante.findUnique({ where: { id_vacante: idVacante } });
  if (!vacante || !["ABIERTA", "EN_SELECCION"].includes(vacante.estado)) return { error: "La vacante no admite postulaciones." };
  const existe = await prisma.postulacion.findUnique({
    where: { id_vacante_id_candidato: { id_vacante: idVacante, id_candidato: idCandidato } },
  });
  if (existe) return { error: "El candidato ya está postulado a esa vacante." };

  const hoy = new Date();
  const postulacion = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.id_usuario', ${String(usuario.id)}, true)`;
    await tx.$executeRaw`SELECT set_config('app.comentario', 'Postulado por RRHH desde la base de talento.', true)`;
    return tx.postulacion.create({
      data: { id_vacante: idVacante, id_candidato: idCandidato, fecha_postulacion: new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate())) },
    });
  });
  const puntaje = await recalcularPostulacion(postulacion.id_postulacion);
  await auditar({ usuarioId: usuario.id, accion: "POSTULAR_CANDIDATO", entidad: "postulacion", idEntidad: postulacion.id_postulacion, detalle: { idCandidato, idVacante } });
  revalidatePath(`/app/candidatos/${idCandidato}`);
  revalidatePath(`/app/vacantes/${idVacante}`);
  revalidatePath("/app/talento");
  return { ok: `Postulación registrada con un puntaje de ${puntaje.toFixed(1)}.`, ts: Date.now() };
}

export async function eliminarCandidato(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("candidatos.eliminar");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idCandidato"));
  const candidato = await prisma.candidato.findUnique({ where: { id_candidato: id } });
  if (!candidato) return { error: "El candidato no existe." };

  // Derecho de supresión: se borran sus postulaciones y, en cascada, perfil y documentos
  await prisma.$transaction([
    prisma.postulacion.deleteMany({ where: { id_candidato: id } }),
    prisma.candidato.delete({ where: { id_candidato: id } }),
  ]);
  await auditar({ usuarioId: usuario.id, accion: "ELIMINAR_CANDIDATO", entidad: "candidato", idEntidad: id, detalle: { correo: candidato.correo } });
  revalidatePath("/app/candidatos");
  redirect("/app/candidatos");
}

export async function eliminarDocumento(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("documentos.eliminar");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idDocumento"));
  const documento = await prisma.documento_candidato.findUnique({ where: { id_documento: id }, select: { id_candidato: true, nombre_archivo: true } });
  if (!documento) return { error: "El documento no existe." };
  await prisma.documento_candidato.delete({ where: { id_documento: id } });
  await recalcularCandidato(documento.id_candidato);
  await auditar({ usuarioId: usuario.id, accion: "ELIMINAR_DOCUMENTO", entidad: "documento_candidato", idEntidad: id, detalle: { archivo: documento.nombre_archivo } });
  revalidatePath("/app/documentos");
  revalidatePath(`/app/candidatos/${documento.id_candidato}`);
  return { ok: "Documento eliminado.", ts: Date.now() };
}
