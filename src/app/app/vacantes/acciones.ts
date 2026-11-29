"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { recalcularVacante } from "@/lib/ats";
import { verificarPermisoAccion } from "@/lib/auth/session";
import { primerError } from "@/lib/validacion";
import type { EstadoAccion } from "@/components/formulario";

const esquemaPregunta = z.object({
  id: z.coerce.number().int().positive().optional(),
  texto: z.string().trim().min(5, "Cada pregunta necesita un texto de al menos 5 caracteres.").max(300),
  tipo: z.enum(["SI_NO", "NUMERO", "TEXTO"]),
  respuestaEsperada: z.string().trim().max(100).optional(),
  esExcluyente: z.boolean(),
  peso: z.coerce.number().int().min(0).max(10),
});

const esquemaVacante = z
  .object({
    idPuesto: z.coerce.number().int().positive("Elegí el puesto."),
    fechaApertura: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de apertura inválida."),
    fechaCierre: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    cantidad: z.coerce.number().int().min(1, "La cantidad debe ser al menos 1.").max(500),
    tipoReclutamiento: z.enum(["INTERNO", "EXTERNO", "MIXTO"]),
    estado: z.enum(["ABIERTA", "EN_SELECCION", "CUBIERTA", "CANCELADA"]),
    preguntas: z.array(esquemaPregunta).max(20),
  })
  .superRefine((v, ctx) => {
    if (v.fechaCierre && v.fechaCierre < v.fechaApertura) {
      ctx.addIssue({ code: "custom", message: "La fecha de cierre no puede ser anterior a la de apertura." });
    }
    v.preguntas.forEach((p, i) => {
      const esperada = p.respuestaEsperada ?? "";
      if (p.tipo === "SI_NO" && esperada && !["SI", "NO"].includes(esperada)) {
        ctx.addIssue({ code: "custom", message: `Pregunta ${i + 1}: la respuesta esperada debe ser SI o NO.` });
      }
      if (p.tipo === "NUMERO" && esperada && !/^-?\d+(\.\d+)?$/.test(esperada)) {
        ctx.addIssue({ code: "custom", message: `Pregunta ${i + 1}: la respuesta esperada debe ser un número.` });
      }
    });
  });

function leerVacante(formData: FormData) {
  let preguntas: unknown = [];
  try {
    preguntas = JSON.parse(String(formData.get("preguntas") ?? "[]"));
  } catch {
    preguntas = [];
  }
  return esquemaVacante.safeParse({
    idPuesto: formData.get("idPuesto"),
    fechaApertura: formData.get("fechaApertura"),
    fechaCierre: formData.get("fechaCierre") ?? "",
    cantidad: formData.get("cantidad"),
    tipoReclutamiento: formData.get("tipoReclutamiento"),
    estado: formData.get("estado"),
    preguntas,
  });
}

const aFecha = (v?: string) => (v ? new Date(`${v}T00:00:00Z`) : null);

export async function guardarVacante(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const idTexto = formData.get("idVacante");
  const id = idTexto ? Number(idTexto) : null;
  const usuario = await verificarPermisoAccion(id ? "vacantes.editar" : "vacantes.crear");
  if ("error" in usuario) return usuario;

  const v = leerVacante(formData);
  if (!v.success) return { error: primerError(v.error) };
  const d = v.data;
  const datos = {
    id_puesto: d.idPuesto,
    fecha_apertura: aFecha(d.fechaApertura)!,
    fecha_cierre: aFecha(d.fechaCierre || undefined),
    cantidad: d.cantidad,
    tipo_reclutamiento: d.tipoReclutamiento,
    estado: d.estado,
  };

  let idVacante: number;
  try {
    idVacante = await prisma.$transaction(async (tx) => {
      const vacante = id
        ? await tx.vacante.update({ where: { id_vacante: id }, data: datos })
        : await tx.vacante.create({ data: datos });

      const actuales = await tx.pregunta_vacante.findMany({ where: { id_vacante: vacante.id_vacante } });
      const conservar = new Set(d.preguntas.map((p) => p.id).filter(Boolean) as number[]);
      const borrar = actuales.filter((p) => !conservar.has(p.id_pregunta)).map((p) => p.id_pregunta);
      if (borrar.length) await tx.pregunta_vacante.deleteMany({ where: { id_pregunta: { in: borrar } } });
      // Orden temporal alto para no chocar con la restricción UNIQUE (id_vacante, orden)
      await tx.pregunta_vacante.updateMany({ where: { id_vacante: vacante.id_vacante }, data: { orden: { increment: 1000 } } });

      for (const [i, p] of d.preguntas.entries()) {
        const fila = {
          orden: i + 1,
          texto: p.texto,
          tipo: p.tipo,
          respuesta_esperada: p.tipo === "TEXTO" ? null : p.respuestaEsperada || null,
          es_excluyente: p.tipo === "TEXTO" ? false : p.esExcluyente,
          peso: p.tipo === "TEXTO" ? 0 : p.peso,
        };
        if (p.id && actuales.some((a) => a.id_pregunta === p.id)) {
          await tx.pregunta_vacante.update({ where: { id_pregunta: p.id }, data: fila });
        } else {
          await tx.pregunta_vacante.create({ data: { ...fila, id_vacante: vacante.id_vacante } });
        }
      }
      return vacante.id_vacante;
    });
  } catch (error) {
    console.error(error);
    return { error: "No se pudo guardar la vacante. Revisá los datos." };
  }

  await recalcularVacante(idVacante);
  await auditar({ usuarioId: usuario.id, accion: id ? "EDITAR_VACANTE" : "CREAR_VACANTE", entidad: "vacante", idEntidad: idVacante, detalle: { preguntas: d.preguntas.length } });
  revalidatePath("/app/vacantes");
  redirect(`/app/vacantes/${idVacante}`);
}

export async function cerrarVacante(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("vacantes.cerrar");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idVacante"));
  const estado = String(formData.get("estado"));
  if (!["CUBIERTA", "CANCELADA", "ABIERTA", "EN_SELECCION"].includes(estado)) return { error: "Estado inválido." };

  const ahora = new Date();
  await prisma.vacante.update({
    where: { id_vacante: id },
    data: {
      estado: estado as "CUBIERTA" | "CANCELADA" | "ABIERTA" | "EN_SELECCION",
      fecha_cierre: ["CUBIERTA", "CANCELADA"].includes(estado) ? new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate())) : null,
    },
  });
  await auditar({ usuarioId: usuario.id, accion: "CAMBIAR_ESTADO_VACANTE", entidad: "vacante", idEntidad: id, detalle: { estado } });
  revalidatePath(`/app/vacantes/${id}`);
  return { ok: "Estado de la vacante actualizado." };
}

export async function recalcularRanking(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("vacantes.recalcular");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idVacante"));
  const n = await recalcularVacante(id);
  await auditar({ usuarioId: usuario.id, accion: "RECALCULAR_RANKING", entidad: "vacante", idEntidad: id, detalle: { postulaciones: n } });
  revalidatePath(`/app/vacantes/${id}`);
  return { ok: `Ranking recalculado: ${n} postulación(es) ponderadas.`, ts: Date.now() };
}

const RESULTADOS = ["EN_PROCESO", "PRESELECCIONADO", "SELECCIONADO", "RECHAZADO"] as const;

export async function cambiarEstadoPostulacion(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await verificarPermisoAccion("candidatos.cambiar_estado");
  if ("error" in usuario) return usuario;
  const id = Number(formData.get("idPostulacion"));
  const resultado = String(formData.get("resultado"));
  const comentario = String(formData.get("comentario") ?? "").trim().slice(0, 500);
  if (!RESULTADOS.includes(resultado as (typeof RESULTADOS)[number])) return { error: "Estado inválido." };

  const previa = await prisma.postulacion.findUnique({ where: { id_postulacion: id } });
  if (!previa) return { error: "La postulación no existe." };
  if (previa.resultado === resultado) return { error: "La postulación ya tiene ese estado." };

  await prisma.$transaction(async (tx) => {
    // El trigger de historial toma el usuario y el comentario de estas variables
    await tx.$executeRaw`SELECT set_config('app.id_usuario', ${String(usuario.id)}, true)`;
    await tx.$executeRaw`SELECT set_config('app.comentario', ${comentario}, true)`;
    await tx.postulacion.update({ where: { id_postulacion: id }, data: { resultado: resultado as (typeof RESULTADOS)[number] } });
  });
  await auditar({
    usuarioId: usuario.id,
    accion: "CAMBIAR_ESTADO_POSTULACION",
    entidad: "postulacion",
    idEntidad: id,
    detalle: { de: previa.resultado, a: resultado, comentario },
  });
  revalidatePath(`/app/vacantes/${previa.id_vacante}`);
  revalidatePath(`/app/candidatos/${previa.id_candidato}`);
  return { ok: "Estado actualizado.", ts: Date.now() };
}
