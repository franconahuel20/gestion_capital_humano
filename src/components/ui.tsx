import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { CircleCheck, CircleX, Info, TriangleExclamationPoint } from "lucide-react";
import { cn } from "@/lib/formato";

type Variante = "primario" | "secundario" | "fantasma" | "peligro" | "exito";
type Tamano = "sm" | "md";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-marca-600 text-white hover:bg-marca-700 shadow-sm",
  secundario: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-xs",
  fantasma: "text-slate-600 hover:bg-slate-100",
  peligro: "bg-rose-600 text-white hover:bg-rose-700 shadow-sm",
  exito: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
};
const TAMANOS: Record<Tamano, string> = {
  sm: "px-2.5 py-1.5 text-xs gap-1.5",
  md: "px-3.5 py-2 text-sm gap-2",
};

export function claseBoton(variante: Variante = "primario", tamano: Tamano = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-lg font-medium transition-colors focus-visible:ring-2 focus-visible:ring-marca-500/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTES[variante],
    TAMANOS[tamano],
    extra,
  );
}

export function Boton({
  variante = "primario",
  tamano = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variante?: Variante; tamano?: Tamano }) {
  return <button className={claseBoton(variante, tamano, className)} {...props} />;
}

export function BotonEnlace({
  href,
  variante = "primario",
  tamano = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante; tamano?: Tamano }) {
  return (
    <Link href={href} className={claseBoton(variante, tamano, className)} {...props}>
      {children}
    </Link>
  );
}

/** Enlace a un archivo generado por una ruta de API (descarga, no navegación). */
export function EnlaceDescarga({
  href,
  variante = "secundario",
  tamano = "md",
  className,
  children,
}: {
  href: string;
  variante?: Variante;
  tamano?: Tamano;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} download className={claseBoton(variante, tamano, className)}>
      {children}
    </a>
  );
}

export function Tarjeta({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-slate-200 bg-white shadow-xs", className)}>{children}</div>;
}

export function TarjetaTitulo({ titulo, descripcion, acciones }: { titulo: ReactNode; descripcion?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function EncabezadoPagina({
  titulo,
  descripcion,
  acciones,
  volver,
}: {
  titulo: ReactNode;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  volver?: { href: string; texto: string };
}) {
  return (
    <div className="mb-6">
      {volver && (
        <Link href={volver.href} className="mb-2 inline-flex text-sm font-medium text-marca-600 hover:text-marca-700">
          ← {volver.texto}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>
          {descripcion && <p className="mt-1 max-w-3xl text-sm text-slate-500">{descripcion}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
    </div>
  );
}

type Tono = "gris" | "marca" | "verde" | "ambar" | "rojo" | "azul" | "violeta";
const TONOS: Record<Tono, string> = {
  gris: "bg-slate-100 text-slate-700 ring-slate-200",
  marca: "bg-marca-50 text-marca-700 ring-marca-100",
  verde: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ambar: "bg-amber-50 text-amber-800 ring-amber-200",
  rojo: "bg-rose-50 text-rose-700 ring-rose-200",
  azul: "bg-sky-50 text-sky-700 ring-sky-200",
  violeta: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Insignia({ tono = "gris", children, title }: { tono?: Tono; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", TONOS[tono])}>
      {children}
    </span>
  );
}

export function tonoResultado(resultado: string): Tono {
  return ({ EN_PROCESO: "azul", PRESELECCIONADO: "violeta", SELECCIONADO: "verde", RECHAZADO: "rojo" } as Record<string, Tono>)[resultado] ?? "gris";
}

export function tonoEstadoVacante(estado: string): Tono {
  return ({ ABIERTA: "verde", EN_SELECCION: "marca", CUBIERTA: "gris", CANCELADA: "rojo" } as Record<string, Tono>)[estado] ?? "gris";
}

export function colorPuntaje(valor: number): string {
  if (valor >= 80) return "bg-emerald-500";
  if (valor >= 60) return "bg-lime-500";
  if (valor >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

/** Barra horizontal 0-100 para los puntajes del ATS. */
export function BarraPuntaje({ valor, etiqueta, compacta }: { valor: number | null | undefined; etiqueta?: string; compacta?: boolean }) {
  if (valor === null || valor === undefined) {
    return <span className="text-xs text-slate-400">{etiqueta ? `${etiqueta}: ` : ""}n/a</span>;
  }
  const v = Math.max(0, Math.min(100, Number(valor)));
  return (
    <div className={cn("w-full", compacta ? "min-w-20" : "min-w-28")}>
      {etiqueta && (
        <div className="mb-0.5 flex justify-between text-[11px] text-slate-500">
          <span>{etiqueta}</span>
          <span className="font-medium text-slate-700">{v.toFixed(0)}</span>
        </div>
      )}
      <div className="flex items-center gap-2">
        <div className={cn("w-full overflow-hidden rounded-full bg-slate-100", compacta ? "h-1.5" : "h-2.5")}>
          <div className={cn("h-full rounded-full", colorPuntaje(v))} style={{ width: `${v}%` }} />
        </div>
        {!etiqueta && <span className="w-12 text-right text-sm font-semibold text-slate-800 tabular-nums">{v.toFixed(1)}</span>}
      </div>
    </div>
  );
}

export function Indicador({ titulo, valor, detalle, icono }: { titulo: string; valor: ReactNode; detalle?: ReactNode; icono?: ReactNode }) {
  return (
    <Tarjeta className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{titulo}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{valor}</p>
          {detalle && <p className="mt-1 text-xs text-slate-500">{detalle}</p>}
        </div>
        {icono && <div className="rounded-lg bg-marca-50 p-2 text-marca-600">{icono}</div>}
      </div>
    </Tarjeta>
  );
}

type TipoAviso = "info" | "exito" | "advertencia" | "error";
const AVISOS: Record<TipoAviso, { clase: string; icono: ReactNode }> = {
  info: { clase: "border-sky-200 bg-sky-50 text-sky-800", icono: <Info className="size-4 shrink-0" /> },
  exito: { clase: "border-emerald-200 bg-emerald-50 text-emerald-800", icono: <CircleCheck className="size-4 shrink-0" /> },
  advertencia: { clase: "border-amber-200 bg-amber-50 text-amber-900", icono: <TriangleExclamationPoint className="size-4 shrink-0" /> },
  error: { clase: "border-rose-200 bg-rose-50 text-rose-800", icono: <CircleX className="size-4 shrink-0" /> },
};

export function Aviso({ tipo = "info", children, className }: { tipo?: TipoAviso; children: ReactNode; className?: string }) {
  const a = AVISOS[tipo];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm", a.clase, className)}>
      <span className="mt-0.5">{a.icono}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Vacio({ titulo, descripcion, accion }: { titulo: string; descripcion?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <p className="text-sm font-semibold text-slate-700">{titulo}</p>
      {descripcion && <p className="mt-1 max-w-md text-sm text-slate-500">{descripcion}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  children,
  className,
  htmlFor,
}: {
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={className}>
      <label className="etiqueta" htmlFor={htmlFor}>
        {etiqueta}
      </label>
      {children}
      {ayuda && <p className="mt-1 text-xs text-slate-500">{ayuda}</p>}
    </div>
  );
}

export function Paginacion({ pagina, totalPaginas, crearHref }: { pagina: number; totalPaginas: number; crearHref: (p: number) => string }) {
  if (totalPaginas <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
      <span>
        Página {pagina} de {totalPaginas}
      </span>
      <div className="flex gap-2">
        {pagina > 1 ? (
          <BotonEnlace href={crearHref(pagina - 1)} variante="secundario" tamano="sm">
            Anterior
          </BotonEnlace>
        ) : null}
        {pagina < totalPaginas ? (
          <BotonEnlace href={crearHref(pagina + 1)} variante="secundario" tamano="sm">
            Siguiente
          </BotonEnlace>
        ) : null}
      </div>
    </div>
  );
}

export function DatoPerfil({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}
