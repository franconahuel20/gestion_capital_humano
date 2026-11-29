import { NextResponse, type NextRequest } from "next/server";
import { ErrorNegocio, registrarPostulacion } from "@/lib/candidatos";
import { ErrorArchivo, procesarArchivo } from "@/lib/cv/extraer";
import { esquemaPostulacion, primerError } from "@/lib/validacion";

// Límite simple por IP contra envíos masivos (suficiente para una sola instancia)
const VENTANA_MS = 10 * 60 * 1000;
const MAXIMO_POR_VENTANA = 10;
const envios = new Map<string, number[]>();

function excedeLimite(ip: string): boolean {
  const ahora = Date.now();
  const recientes = (envios.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  recientes.push(ahora);
  envios.set(ip, recientes);
  return recientes.length > MAXIMO_POR_VENTANA;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (excedeLimite(ip)) {
    return NextResponse.json({ error: "Demasiadas postulaciones seguidas. Esperá unos minutos." }, { status: 429 });
  }

  let formulario: FormData;
  try {
    formulario = await request.formData();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  let json: unknown;
  try {
    json = JSON.parse(String(formulario.get("datos") ?? ""));
  } catch {
    return NextResponse.json({ error: "Datos de la postulación inválidos." }, { status: 400 });
  }
  const validacion = esquemaPostulacion.safeParse(json);
  if (!validacion.success) {
    return NextResponse.json({ error: primerError(validacion.error) }, { status: 400 });
  }

  try {
    const cv = formulario.get("cv");
    const archivo = cv instanceof File && cv.size > 0 ? await procesarArchivo(cv) : null;
    const resultado = await registrarPostulacion(validacion.data, archivo);
    return NextResponse.json({ codigo: resultado.codigo, id: resultado.idPostulacion }, { status: 201 });
  } catch (error) {
    if (error instanceof ErrorNegocio || error instanceof ErrorArchivo) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Error al registrar la postulación", error);
    return NextResponse.json({ error: "No se pudo registrar la postulación. Intentá más tarde." }, { status: 500 });
  }
}
