import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { obtenerUsuario, puede } from "@/lib/auth/session";
import { consultarRanking, consultarTalento, type FiltrosAts } from "@/lib/consultas";
import { aCsv, respuestaCsv } from "@/lib/csv";
import { etiqueta } from "@/lib/formato";

const PERMISOS: Record<string, string> = {
  ranking: "candidatos.exportar",
  candidatos: "candidatos.exportar",
  talento: "talento.exportar",
  empleados: "empleados.exportar",
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ recurso: string }> }) {
  const { recurso } = await params;
  const permiso = PERMISOS[recurso];
  if (!permiso) return NextResponse.json({ error: "Recurso desconocido." }, { status: 404 });

  const usuario = await obtenerUsuario();
  if (!usuario) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!puede(usuario, permiso)) return NextResponse.json({ error: `Sin permiso (${permiso}).` }, { status: 403 });

  const sp = request.nextUrl.searchParams;
  const filtros = Object.fromEntries(sp.entries()) as FiltrosAts;
  const hoy = new Date().toISOString().slice(0, 10);
  let csv: string;
  let nombre: string;

  if (recurso === "ranking") {
    const idVacante = Number(sp.get("vacante"));
    if (!Number.isInteger(idVacante)) return NextResponse.json({ error: "Falta la vacante." }, { status: 400 });
    const filas = await consultarRanking(idVacante, filtros);
    csv = aCsv(
      ["Posición", "Candidato", "Correo", "Teléfono", "Nivel educativo", "Años exp.", "Puntaje total", "Educación", "Experiencia", "Competencias", "Palabras clave", "Cuestionario", "Cumple excluyentes", "Motivos de descarte", "Palabras encontradas", "Estado"],
      filas.map((r) => [
        r.posicion, r.nombre, r.correo, r.telefono, r.nivel, r.anios_experiencia, r.puntaje_total, r.puntaje_educacion,
        r.puntaje_experiencia, r.puntaje_competencias, r.puntaje_palabras_clave, r.puntaje_cuestionario,
        r.cumple_excluyentes ? "Sí" : "No", r.motivos_descarte, r.palabras_encontradas, etiqueta("resultado", r.resultado),
      ]),
    );
    nombre = `ranking_vacante_${idVacante}_${hoy}.csv`;
  } else if (recurso === "talento") {
    const idPuesto = Number(sp.get("puesto"));
    if (!Number.isInteger(idPuesto)) return NextResponse.json({ error: "Falta el puesto." }, { status: 400 });
    const filas = await consultarTalento(idPuesto, filtros);
    csv = aCsv(
      ["Posición", "Candidato", "Correo", "Teléfono", "Ciudad", "Nivel educativo", "Años exp.", "Puntaje total", "Educación", "Experiencia", "Competencias", "Palabras clave", "Cumple excluyentes", "Motivos de descarte", "Ya postulado"],
      filas.map((r) => [
        r.posicion, r.nombre, r.correo, r.telefono, r.ciudad, r.nivel, r.anios_experiencia, r.puntaje_total, r.puntaje_educacion,
        r.puntaje_experiencia, r.puntaje_competencias, r.puntaje_palabras_clave, r.cumple_excluyentes ? "Sí" : "No",
        r.motivos_descarte, r.postulado ? "Sí" : "No",
      ]),
    );
    nombre = `talento_puesto_${idPuesto}_${hoy}.csv`;
  } else if (recurso === "candidatos") {
    const candidatos = await prisma.candidato.findMany({
      orderBy: { id_candidato: "asc" },
      include: { nivel_educativo: true, _count: { select: { postulacion: true, documento_candidato: true } } },
    });
    csv = aCsv(
      ["Id", "Nombres", "Apellidos", "Documento", "Correo", "Teléfono", "Ciudad", "Nivel educativo", "Años exp.", "Expectativa (US$)", "Disponibilidad", "Origen", "Postulaciones", "Documentos", "Registro"],
      candidatos.map((c) => [
        c.id_candidato, c.nombres, c.apellidos, c.documento_identidad, c.correo, c.telefono, c.ciudad, c.nivel_educativo?.nombre,
        c.anios_experiencia, c.expectativa_salarial?.toString(), etiqueta("disponibilidad", c.disponibilidad), etiqueta("origen", c.origen),
        c._count.postulacion, c._count.documento_candidato, c.fecha_registro,
      ]),
    );
    nombre = `candidatos_${hoy}.csv`;
  } else {
    const empleados = await prisma.empleado.findMany({
      orderBy: { legajo: "asc" },
      include: { ocupacion_puesto: { where: { fecha_fin: null }, include: { puesto: { include: { unidad_organizativa: true } } } } },
    });
    csv = aCsv(
      ["Legajo", "Nombres", "Apellidos", "Documento", "Correo", "Teléfono", "Ingreso", "Estado", "Puesto actual", "Unidad"],
      empleados.map((e) => [
        e.legajo, e.nombres, e.apellidos, e.documento_identidad, e.correo, e.telefono, e.fecha_ingreso, e.estado,
        e.ocupacion_puesto.map((o) => o.puesto.denominacion).join(" / "),
        e.ocupacion_puesto.map((o) => o.puesto.unidad_organizativa.nombre).join(" / "),
      ]),
    );
    nombre = `empleados_${hoy}.csv`;
  }

  await auditar({ usuarioId: usuario.id, accion: "EXPORTAR_CSV", entidad: recurso, detalle: Object.fromEntries(sp.entries()) });
  return respuestaCsv(nombre, csv);
}
