import { z } from "zod";

/** Convierte "" y null en undefined antes de validar (campos opcionales de formularios). */
const opcional = <T extends z.ZodType>(esquema: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), esquema.optional());

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).");

export const DISPONIBILIDADES = ["INMEDIATA", "QUINCE_DIAS", "TREINTA_DIAS", "A_CONVENIR"] as const;

export const esquemaFormacion = z.object({
  idNivelEducativo: z.coerce.number().int().positive(),
  titulo: z.string().trim().min(2, "Indicá el título.").max(150),
  institucion: opcional(z.string().trim().max(150)),
  anioEgreso: opcional(z.coerce.number().int().min(1950).max(2100)),
  enCurso: z.coerce.boolean().default(false),
});

export const esquemaExperiencia = z
  .object({
    empresa: z.string().trim().min(2, "Indicá la empresa.").max(150),
    cargo: z.string().trim().min(2, "Indicá el cargo.").max(150),
    fechaInicio: fecha,
    fechaFin: opcional(fecha),
    descripcion: opcional(z.string().trim().max(2000)),
  })
  .refine((e) => !e.fechaFin || e.fechaFin >= e.fechaInicio, {
    message: "La fecha de fin no puede ser anterior a la de inicio.",
    path: ["fechaFin"],
  });

export const esquemaPostulacion = z
  .object({
    modo: z.enum(["formulario", "cv"]),
    idVacante: z.coerce.number().int().positive(),
    nombres: z.string().trim().min(2, "Ingresá tus nombres.").max(80),
    apellidos: z.string().trim().min(2, "Ingresá tus apellidos.").max(80),
    correo: z.email("Correo electrónico inválido.").max(120).transform((v) => v.toLowerCase()),
    documento: opcional(z.string().trim().max(20)),
    telefono: opcional(z.string().trim().max(25)),
    ciudad: opcional(z.string().trim().max(80)),
    fechaNacimiento: opcional(fecha),
    linkedin: opcional(z.url("La URL de LinkedIn no es válida.").max(200)),
    idNivelEducativo: opcional(z.coerce.number().int().positive()),
    aniosExperiencia: opcional(z.coerce.number().int().min(0).max(40)),
    expectativaSalarial: opcional(z.coerce.number().positive().max(9_999_999)),
    disponibilidad: opcional(z.enum(DISPONIBILIDADES)),
    resumen: opcional(z.string().trim().max(2000)),
    formacion: z.array(esquemaFormacion).max(10).default([]),
    experiencia: z.array(esquemaExperiencia).max(10).default([]),
    competencias: z
      .array(z.object({ idCompetencia: z.coerce.number().int().positive(), nivel: z.coerce.number().int().min(1).max(5) }))
      .max(80)
      .default([]),
    respuestas: z
      .array(z.object({ idPregunta: z.coerce.number().int().positive(), respuesta: z.string().trim().min(1).max(500) }))
      .max(30)
      .default([]),
    aceptaDatos: z.literal(true, { error: "Debés aceptar el tratamiento de tus datos personales." }),
    // Campo trampa para bots: siempre debe llegar vacío
    sitioWeb: z.string().max(0, "Solicitud rechazada.").optional(),
  })
  .superRefine((d, ctx) => {
    if (d.modo === "formulario") {
      if (d.idNivelEducativo === undefined)
        ctx.addIssue({ code: "custom", message: "Seleccioná tu nivel educativo.", path: ["idNivelEducativo"] });
      if (d.aniosExperiencia === undefined)
        ctx.addIssue({ code: "custom", message: "Indicá tus años de experiencia.", path: ["aniosExperiencia"] });
    }
  });

export type DatosPostulacion = z.infer<typeof esquemaPostulacion>;

/** Primer mensaje de error de zod, listo para mostrar al usuario. */
export function primerError(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? "Datos inválidos.";
}
