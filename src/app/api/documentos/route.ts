import { NextResponse, type NextRequest } from "next/server";
import { auditar } from "@/lib/auditoria";
import { obtenerUsuario, puede } from "@/lib/auth/session";
import { ErrorNegocio, importarCv } from "@/lib/candidatos";
import { ErrorArchivo, procesarArchivo } from "@/lib/cv/extraer";

/**
 * Carga de un CV al repositorio (un archivo por petición, para mostrar el
 * avance de cada uno). Campos: archivo, idCandidato? e idVacante?.
 */
export async function POST(request: NextRequest) {
  const usuario = await obtenerUsuario();
  if (!usuario) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!puede(usuario, "documentos.subir")) return NextResponse.json({ error: "Sin permiso para subir documentos." }, { status: 403 });

  let formulario: FormData;
  try {
    formulario = await request.formData();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const archivo = formulario.get("archivo");
  if (!(archivo instanceof File)) return NextResponse.json({ error: "No se recibió ningún archivo." }, { status: 400 });

  const idCandidato = Number(formulario.get("idCandidato")) || undefined;
  const idVacante = Number(formulario.get("idVacante")) || undefined;

  try {
    const procesado = await procesarArchivo(archivo);
    const resultado = await importarCv(procesado, { idCandidato, idVacante, usuarioId: usuario.id });
    await auditar({
      usuarioId: usuario.id,
      accion: "SUBIR_CV",
      entidad: "candidato",
      idEntidad: resultado.idCandidato,
      detalle: { archivo: resultado.archivo, candidatoNuevo: resultado.candidatoNuevo, idVacante: idVacante ?? null },
    });
    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    if (error instanceof ErrorArchivo || error instanceof ErrorNegocio) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Error al importar el CV", error);
    return NextResponse.json({ error: "No se pudo procesar el archivo." }, { status: 500 });
  }
}
