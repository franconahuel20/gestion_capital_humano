import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { obtenerUsuario, puede } from "@/lib/auth/session";

const VISIBLES_EN_NAVEGADOR = new Set(["application/pdf", "text/plain"]);

/** Descarga (o muestra en el navegador con ?ver=1) un documento del repositorio. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await obtenerUsuario();
  if (!usuario) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!puede(usuario, "documentos.descargar")) return NextResponse.json({ error: "Sin permiso para descargar documentos." }, { status: 403 });

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Documento inválido." }, { status: 400 });

  const documento = await prisma.documento_candidato.findUnique({
    where: { id_documento: id },
    select: { id_documento: true, nombre_archivo: true, tipo_mime: true, contenido: true, id_candidato: true },
  });
  if (!documento) return NextResponse.json({ error: "El documento no existe." }, { status: 404 });

  const enLinea = request.nextUrl.searchParams.get("ver") === "1" && VISIBLES_EN_NAVEGADOR.has(documento.tipo_mime);
  if (!enLinea) {
    await auditar({ usuarioId: usuario.id, accion: "DESCARGAR_DOCUMENTO", entidad: "documento_candidato", idEntidad: id, detalle: { archivo: documento.nombre_archivo } });
  }
  const nombre = encodeURIComponent(documento.nombre_archivo);
  return new Response(Buffer.from(documento.contenido), {
    headers: {
      "Content-Type": documento.tipo_mime === "text/plain" ? "text/plain; charset=utf-8" : documento.tipo_mime,
      "Content-Disposition": `${enLinea ? "inline" : "attachment"}; filename*=UTF-8''${nombre}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
