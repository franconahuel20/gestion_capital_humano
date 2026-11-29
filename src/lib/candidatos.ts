import { prisma } from "@/lib/db";
import { recalcularCandidato, recalcularPostulacion } from "@/lib/ats";
import { analizarCv, normalizar, type DatosCv } from "@/lib/cv/analizar";
import type { ArchivoProcesado } from "@/lib/cv/extraer";
import type { DatosPostulacion } from "@/lib/validacion";

export class ErrorNegocio extends Error {}

const ESTADOS_ABIERTOS = new Set(["ABIERTA", "EN_SELECCION"]);

export function codigoPostulacion(id: number): string {
  return `P-${String(id).padStart(6, "0")}`;
}

async function catalogos() {
  const [competencias, niveles] = await Promise.all([
    prisma.competencia.findMany({ select: { id_competencia: true, nombre: true } }),
    prisma.nivel_educativo.findMany({ select: { id_nivel_educativo: true, orden: true } }),
  ]);
  const idPorOrden = new Map(niveles.map((n) => [n.orden, n.id_nivel_educativo]));
  const ordenPorId = new Map(niveles.map((n) => [n.id_nivel_educativo, n.orden]));
  return { competencias, idPorOrden, ordenPorId };
}

function hoyUtc(): Date {
  const ahora = new Date();
  return new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
}

const aFecha = (valor?: string) => (valor ? new Date(`${valor}T00:00:00Z`) : undefined);

/** Nivel educativo más alto entre los informados (comparando por orden). */
function nivelMasAlto(ordenPorId: Map<number, number>, ...ids: (number | null | undefined)[]): number | null {
  let mejor: number | null = null;
  for (const id of ids) {
    if (!id) continue;
    if (mejor === null || (ordenPorId.get(id) ?? 0) > (ordenPorId.get(mejor) ?? 0)) mejor = id;
  }
  return mejor;
}

export interface ResultadoPostulacion {
  idPostulacion: number;
  idCandidato: number;
  codigo: string;
  puntaje: number;
}

/**
 * Registra una postulación del portal público (formulario completo o solo CV):
 * crea o actualiza al candidato, guarda formación, experiencia, competencias,
 * respuestas y CV, y calcula el puntaje ATS.
 */
export async function registrarPostulacion(
  datos: DatosPostulacion,
  archivo: ArchivoProcesado | null,
): Promise<ResultadoPostulacion> {
  const vacante = await prisma.vacante.findUnique({
    where: { id_vacante: datos.idVacante },
    include: { pregunta_vacante: true },
  });
  if (!vacante || !ESTADOS_ABIERTOS.has(vacante.estado)) {
    throw new ErrorNegocio("La vacante no existe o ya no recibe postulaciones.");
  }
  if (datos.modo === "cv" && !archivo) throw new ErrorNegocio("Adjuntá tu CV en PDF, DOCX o TXT.");

  // Cuestionario: las preguntas SI/NO y numéricas son obligatorias
  const respuestas = new Map(datos.respuestas.map((r) => [r.idPregunta, r.respuesta]));
  for (const pregunta of vacante.pregunta_vacante) {
    const respuesta = respuestas.get(pregunta.id_pregunta);
    if (pregunta.tipo !== "TEXTO" && !respuesta) {
      throw new ErrorNegocio(`Respondé la pregunta: "${pregunta.texto}"`);
    }
    if (pregunta.tipo === "NUMERO" && respuesta && !/^\s*-?\d+([.,]\d+)?\s*$/.test(respuesta)) {
      throw new ErrorNegocio(`La respuesta a "${pregunta.texto}" debe ser un número.`);
    }
    if (pregunta.tipo === "SI_NO" && respuesta && !["SI", "NO"].includes(respuesta)) {
      throw new ErrorNegocio(`Respondé SI o NO a "${pregunta.texto}".`);
    }
  }

  const { competencias: catalogo, idPorOrden, ordenPorId } = await catalogos();
  const cv: DatosCv | null = archivo ? analizarCv(archivo.texto, catalogo) : null;
  const idNivelCv = cv?.ordenEducativo ? idPorOrden.get(cv.ordenEducativo) : undefined;

  const existente =
    (await prisma.candidato.findUnique({ where: { correo: datos.correo } })) ??
    (datos.documento ? await prisma.candidato.findUnique({ where: { documento_identidad: datos.documento } }) : null);

  if (existente && datos.documento && existente.documento_identidad && existente.documento_identidad !== datos.documento) {
    throw new ErrorNegocio("Ese correo ya está registrado con otro documento de identidad.");
  }
  if (existente && existente.correo !== datos.correo) {
    const otro = await prisma.candidato.findUnique({ where: { correo: datos.correo } });
    if (otro) throw new ErrorNegocio("Ese documento ya está registrado con otro correo.");
  }

  const resultado = await prisma.$transaction(
    async (tx) => {
      const campos = {
        nombres: datos.nombres,
        apellidos: datos.apellidos,
        correo: datos.correo,
        documento_identidad: datos.documento ?? existente?.documento_identidad ?? null,
        telefono: datos.telefono ?? cv?.telefono ?? existente?.telefono ?? null,
        ciudad: datos.ciudad ?? existente?.ciudad ?? null,
        fecha_nacimiento: aFecha(datos.fechaNacimiento) ?? existente?.fecha_nacimiento ?? null,
        linkedin_url: datos.linkedin ?? cv?.linkedin ?? existente?.linkedin_url ?? null,
        resumen_profesional: datos.resumen ?? existente?.resumen_profesional ?? null,
        expectativa_salarial: datos.expectativaSalarial ?? existente?.expectativa_salarial ?? null,
        disponibilidad: datos.disponibilidad ?? existente?.disponibilidad ?? null,
        // Lo declarado en el formulario manda; si no se declaró, el más alto detectado
        id_nivel_educativo:
          datos.idNivelEducativo ??
          nivelMasAlto(ordenPorId, idNivelCv, existente?.id_nivel_educativo, ...datos.formacion.map((f) => f.idNivelEducativo)),
        anios_experiencia: datos.aniosExperiencia ?? cv?.aniosExperiencia ?? existente?.anios_experiencia ?? 0,
        acepta_tratamiento_datos: true,
      };

      const candidato = existente
        ? await tx.candidato.update({ where: { id_candidato: existente.id_candidato }, data: campos })
        : await tx.candidato.create({ data: { ...campos, origen: datos.modo === "cv" ? "CARGA_CV" : "FORMULARIO" } });
      const idCandidato = candidato.id_candidato;

      const yaPostulado = await tx.postulacion.findUnique({
        where: { id_vacante_id_candidato: { id_vacante: vacante.id_vacante, id_candidato: idCandidato } },
      });
      if (yaPostulado) throw new ErrorNegocio("Ya existe una postulación con este correo para esta vacante.");

      // Formación y experiencia: se agregan las que no estaban cargadas
      const formacionPrevia = await tx.candidato_formacion.findMany({ where: { id_candidato: idCandidato } });
      for (const f of datos.formacion) {
        const repetida = formacionPrevia.some(
          (p) => normalizar(p.titulo) === normalizar(f.titulo) && normalizar(p.institucion ?? "") === normalizar(f.institucion ?? ""),
        );
        if (!repetida) {
          await tx.candidato_formacion.create({
            data: {
              id_candidato: idCandidato,
              id_nivel_educativo: f.idNivelEducativo,
              titulo: f.titulo,
              institucion: f.institucion ?? null,
              anio_egreso: f.enCurso ? null : (f.anioEgreso ?? null),
              en_curso: f.enCurso,
            },
          });
        }
      }
      const experienciaPrevia = await tx.candidato_experiencia.findMany({ where: { id_candidato: idCandidato } });
      for (const e of datos.experiencia) {
        const inicio = aFecha(e.fechaInicio)!;
        const repetida = experienciaPrevia.some(
          (p) => normalizar(p.empresa) === normalizar(e.empresa) && p.fecha_inicio.getTime() === inicio.getTime(),
        );
        if (!repetida) {
          await tx.candidato_experiencia.create({
            data: {
              id_candidato: idCandidato,
              empresa: e.empresa,
              cargo: e.cargo,
              fecha_inicio: inicio,
              fecha_fin: aFecha(e.fechaFin) ?? null,
              descripcion: e.descripcion ?? null,
            },
          });
        }
      }

      // Competencias: lo declarado en el formulario manda; lo detectado en el CV completa
      const actuales = new Map(
        (await tx.candidato_competencia.findMany({ where: { id_candidato: idCandidato } })).map((c) => [c.id_competencia, c]),
      );
      for (const c of datos.competencias) {
        await tx.candidato_competencia.upsert({
          where: { id_candidato_id_competencia: { id_candidato: idCandidato, id_competencia: c.idCompetencia } },
          create: { id_candidato: idCandidato, id_competencia: c.idCompetencia, nivel: c.nivel, origen: "DECLARADA" },
          update: { nivel: c.nivel, origen: "DECLARADA" },
        });
        actuales.set(c.idCompetencia, { id_candidato: idCandidato, id_competencia: c.idCompetencia, nivel: c.nivel, origen: "DECLARADA" });
      }
      for (const c of cv?.competencias ?? []) {
        if (!actuales.has(c.idCompetencia)) {
          await tx.candidato_competencia.create({
            data: { id_candidato: idCandidato, id_competencia: c.idCompetencia, nivel: c.nivel, origen: "EXTRAIDA_CV" },
          });
        }
      }

      await tx.$executeRaw`SELECT set_config('app.comentario', 'Postulación recibida desde el portal de empleo.', true)`;
      const postulacion = await tx.postulacion.create({
        data: { id_vacante: vacante.id_vacante, id_candidato: idCandidato, fecha_postulacion: hoyUtc() },
      });

      for (const pregunta of vacante.pregunta_vacante) {
        const respuesta = respuestas.get(pregunta.id_pregunta);
        if (respuesta) {
          await tx.respuesta_postulacion.create({
            data: { id_postulacion: postulacion.id_postulacion, id_pregunta: pregunta.id_pregunta, respuesta },
          });
        }
      }

      if (archivo) {
        const previo = await tx.documento_candidato.findUnique({
          where: { id_candidato_hash_sha256: { id_candidato: idCandidato, hash_sha256: archivo.hash } },
        });
        if (previo) {
          await tx.documento_candidato.update({
            where: { id_documento: previo.id_documento },
            data: { id_postulacion: postulacion.id_postulacion },
          });
        } else {
          await tx.documento_candidato.create({
            data: {
              id_candidato: idCandidato,
              id_postulacion: postulacion.id_postulacion,
              tipo_documento: "CV",
              nombre_archivo: archivo.nombre,
              tipo_mime: archivo.mime,
              tamano_bytes: archivo.tamano,
              contenido: archivo.bytes,
              hash_sha256: archivo.hash,
              texto_extraido: archivo.texto,
            },
          });
        }
      }

      return { idCandidato, idPostulacion: postulacion.id_postulacion };
    },
    { timeout: 20_000 },
  );

  const puntaje = await recalcularPostulacion(resultado.idPostulacion);
  return { ...resultado, codigo: codigoPostulacion(resultado.idPostulacion), puntaje };
}

export interface ResultadoImportacion {
  archivo: string;
  idCandidato: number;
  candidato: string;
  correo: string;
  candidatoNuevo: boolean;
  idPostulacion: number | null;
  puntaje: number | null;
  advertencias: string[];
}

/**
 * Carga interna de un CV desde el repositorio: lo asocia a un candidato
 * existente o crea uno nuevo con los datos detectados, y opcionalmente lo
 * postula a una vacante.
 */
export async function importarCv(
  archivo: ArchivoProcesado,
  opciones: { idCandidato?: number; idVacante?: number; usuarioId: number },
): Promise<ResultadoImportacion> {
  const { competencias: catalogo, idPorOrden } = await catalogos();
  const cv = analizarCv(archivo.texto, catalogo);
  const advertencias: string[] = [];

  if (opciones.idVacante) {
    const vacante = await prisma.vacante.findUnique({ where: { id_vacante: opciones.idVacante } });
    if (!vacante || !ESTADOS_ABIERTOS.has(vacante.estado)) {
      throw new ErrorNegocio("La vacante elegida no existe o está cerrada.");
    }
  }

  let candidato = opciones.idCandidato
    ? await prisma.candidato.findUnique({ where: { id_candidato: opciones.idCandidato } })
    : cv.correo
      ? await prisma.candidato.findUnique({ where: { correo: cv.correo } })
      : null;
  if (opciones.idCandidato && !candidato) throw new ErrorNegocio("El candidato elegido no existe.");

  let candidatoNuevo = false;
  if (!candidato) {
    if (!cv.correo) advertencias.push("No se detectó un correo en el CV: se generó uno provisorio.");
    if (!cv.nombres) advertencias.push("No se detectó el nombre: se usó el nombre del archivo.");
    const base = archivo.nombre.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Candidato";
    candidato = await prisma.candidato.create({
      data: {
        nombres: cv.nombres ?? base.slice(0, 80),
        apellidos: cv.apellidos ?? "(sin apellido)",
        correo: cv.correo ?? `cv-${archivo.hash.slice(0, 12)}@sin-correo.invalid`,
        telefono: cv.telefono,
        linkedin_url: cv.linkedin,
        id_nivel_educativo: cv.ordenEducativo ? (idPorOrden.get(cv.ordenEducativo) ?? null) : null,
        anios_experiencia: cv.aniosExperiencia ?? 0,
        origen: "CARGA_INTERNA",
        acepta_tratamiento_datos: false,
      },
    });
    candidatoNuevo = true;
  }
  const idCandidato = candidato.id_candidato;

  const repetido = await prisma.documento_candidato.findUnique({
    where: { id_candidato_hash_sha256: { id_candidato: idCandidato, hash_sha256: archivo.hash } },
  });
  if (repetido) throw new ErrorNegocio(`Ese archivo ya está cargado para ${candidato.nombres} ${candidato.apellidos}.`);

  let idPostulacion: number | null = null;
  if (opciones.idVacante) {
    const previa = await prisma.postulacion.findUnique({
      where: { id_vacante_id_candidato: { id_vacante: opciones.idVacante, id_candidato: idCandidato } },
    });
    if (previa) {
      idPostulacion = previa.id_postulacion;
      advertencias.push("El candidato ya estaba postulado a la vacante.");
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.id_usuario', ${String(opciones.usuarioId)}, true)`;
        await tx.$executeRaw`SELECT set_config('app.comentario', 'Postulación cargada por RRHH desde el repositorio de CV.', true)`;
        const nueva = await tx.postulacion.create({
          data: { id_vacante: opciones.idVacante!, id_candidato: idCandidato, fecha_postulacion: hoyUtc() },
        });
        idPostulacion = nueva.id_postulacion;
      });
    }
  }

  await prisma.documento_candidato.create({
    data: {
      id_candidato: idCandidato,
      id_postulacion: idPostulacion,
      tipo_documento: "CV",
      nombre_archivo: archivo.nombre,
      tipo_mime: archivo.mime,
      tamano_bytes: archivo.tamano,
      contenido: archivo.bytes,
      hash_sha256: archivo.hash,
      texto_extraido: archivo.texto,
      id_usuario_carga: opciones.usuarioId,
    },
  });

  const existentes = new Set(
    (await prisma.candidato_competencia.findMany({ where: { id_candidato: idCandidato } })).map((c) => c.id_competencia),
  );
  const nuevas = cv.competencias.filter((c) => !existentes.has(c.idCompetencia));
  if (nuevas.length > 0) {
    await prisma.candidato_competencia.createMany({
      data: nuevas.map((c) => ({ id_candidato: idCandidato, id_competencia: c.idCompetencia, nivel: c.nivel, origen: "EXTRAIDA_CV" as const })),
    });
  }

  await recalcularCandidato(idCandidato);
  const puntaje = idPostulacion
    ? Number((await prisma.postulacion.findUnique({ where: { id_postulacion: idPostulacion } }))?.puntaje_seleccion ?? 0)
    : null;

  return {
    archivo: archivo.nombre,
    idCandidato,
    candidato: `${candidato.nombres} ${candidato.apellidos}`,
    correo: candidato.correo,
    candidatoNuevo,
    idPostulacion,
    puntaje,
    advertencias,
  };
}
