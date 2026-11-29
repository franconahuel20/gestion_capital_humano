import { createHash } from "node:crypto";

export const TAMANO_MAXIMO_CV = 5 * 1024 * 1024; // 5 MB

export type TipoArchivo = "pdf" | "docx" | "txt";

export const MIME_POR_TIPO: Record<TipoArchivo, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

export interface ArchivoProcesado {
  tipo: TipoArchivo;
  mime: string;
  nombre: string;
  bytes: Uint8Array<ArrayBuffer>;
  tamano: number;
  hash: string;
  texto: string;
}

export class ErrorArchivo extends Error {}

/** Identifica el formato por su contenido (no por la extensión que envía el navegador). */
function detectarTipo(bytes: Uint8Array, nombre: string): TipoArchivo | null {
  const inicio = String.fromCharCode(...bytes.slice(0, 5));
  if (inicio === "%PDF-") return "pdf";
  const esZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (esZip && nombre.toLowerCase().endsWith(".docx")) return "docx";
  if (nombre.toLowerCase().endsWith(".txt")) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return "txt";
    } catch {
      return null;
    }
  }
  return null;
}

function limpiarTexto(texto: string): string {
  return texto
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function textoDePdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

async function textoDeDocx(bytes: Uint8Array): Promise<string> {
  const mammoth = await import("mammoth");
  const resultado = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  return resultado.value;
}

/** Valida el archivo, calcula su hash y extrae el texto para el ATS. */
export async function procesarArchivo(archivo: File): Promise<ArchivoProcesado> {
  if (archivo.size === 0) throw new ErrorArchivo("El archivo está vacío.");
  if (archivo.size > TAMANO_MAXIMO_CV) throw new ErrorArchivo("El archivo supera los 5 MB permitidos.");

  const nombre = archivo.name.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 200) || "documento";
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipo(bytes, nombre);
  if (!tipo) throw new ErrorArchivo("Formato no admitido. Subí un archivo PDF, DOCX o TXT.");

  let texto = "";
  try {
    if (tipo === "pdf") texto = await textoDePdf(bytes);
    else if (tipo === "docx") texto = await textoDeDocx(bytes);
    else texto = new TextDecoder("utf-8").decode(bytes);
  } catch {
    throw new ErrorArchivo("No se pudo leer el contenido del archivo. Verificá que no esté dañado ni protegido con contraseña.");
  }

  return {
    tipo,
    mime: MIME_POR_TIPO[tipo],
    nombre,
    bytes,
    tamano: bytes.byteLength,
    hash: createHash("sha256").update(bytes).digest("hex"),
    texto: limpiarTexto(texto).slice(0, 200_000),
  };
}
