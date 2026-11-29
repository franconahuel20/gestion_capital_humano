/** CSV con separador ";" y BOM UTF-8: Excel en español lo abre con columnas y tildes correctas. */
export function aCsv(encabezados: string[], filas: (string | number | boolean | null | undefined | Date)[][]): string {
  const celda = (v: string | number | boolean | null | undefined | Date) => {
    if (v === null || v === undefined) return "";
    const texto = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
    // Evita inyección de fórmulas al abrir el archivo en una planilla
    const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
    return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
  };
  const lineas = [encabezados, ...filas].map((f) => f.map(celda).join(";"));
  return "﻿" + lineas.join("\r\n");
}

export function respuestaCsv(nombre: string, contenido: string): Response {
  return new Response(contenido, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
