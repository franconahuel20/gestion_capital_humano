const ZONA = process.env.APP_TIMEZONE ?? "America/Argentina/Tucuman";

export function cn(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(" ");
}

/** Fecha sin hora (columnas DATE): se muestra tal cual se guardó. */
export function fecha(valor: Date | string | null | undefined): string {
  if (!valor) return "—";
  const d = typeof valor === "string" ? new Date(valor) : valor;
  return new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

/** Fecha y hora (columnas TIMESTAMP guardadas en UTC) en la zona de la aplicación. */
export function fechaHora(valor: Date | string | null | undefined): string {
  if (!valor) return "—";
  const d = typeof valor === "string" ? new Date(valor) : valor;
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function numero(valor: number | string | { toString(): string } | null | undefined, decimales = 0): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  const n = Number(valor);
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(n);
}

export function moneda(valor: number | string | { toString(): string } | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  return `US$ ${numero(valor, 2)}`;
}

export function tamanoArchivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${numero(bytes / 1024, 1)} KB`;
  return `${numero(bytes / (1024 * 1024), 1)} MB`;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export const ETIQUETAS = {
  resultado: {
    EN_PROCESO: "En proceso",
    PRESELECCIONADO: "Preseleccionado",
    SELECCIONADO: "Seleccionado",
    RECHAZADO: "Rechazado",
  },
  estadoVacante: {
    ABIERTA: "Abierta",
    EN_SELECCION: "En selección",
    CUBIERTA: "Cubierta",
    CANCELADA: "Cancelada",
  },
  disponibilidad: {
    INMEDIATA: "Inmediata",
    QUINCE_DIAS: "15 días",
    TREINTA_DIAS: "30 días",
    A_CONVENIR: "A convenir",
  },
  origen: {
    FORMULARIO: "Formulario web",
    CARGA_CV: "Carga de CV",
    CARGA_INTERNA: "Carga interna",
    EMPLEADO_INTERNO: "Empleado interno",
  },
  reclutamiento: { INTERNO: "Interno", EXTERNO: "Externo", MIXTO: "Mixto" },
  tipoPregunta: { SI_NO: "Sí / No", NUMERO: "Número (mínimo)", TEXTO: "Texto libre" },
  tipoDocumento: {
    CV: "CV",
    CERTIFICADO: "Certificado",
    CARTA_PRESENTACION: "Carta de presentación",
    OTRO: "Otro",
  },
} as const;

export function etiqueta<T extends keyof typeof ETIQUETAS>(grupo: T, valor: string | null | undefined): string {
  if (!valor) return "—";
  return (ETIQUETAS[grupo] as Record<string, string>)[valor] ?? valor;
}
