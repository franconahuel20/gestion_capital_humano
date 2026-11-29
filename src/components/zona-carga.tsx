"use client";

import { useRef, useState } from "react";
import { CloudUpload, FileText, X } from "lucide-react";
import { cn, tamanoArchivo } from "@/lib/formato";

export const ACEPTAR_CV = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
export const MAXIMO_BYTES = 5 * 1024 * 1024;

/** Zona para arrastrar y soltar archivos (o elegirlos con el explorador). */
export function ZonaCarga({
  multiple = false,
  archivos,
  onCambio,
  titulo = "Arrastrá tu CV acá",
  descripcion = "o hacé clic para elegirlo · PDF, DOCX o TXT · hasta 5 MB",
  deshabilitada,
  id = "zona-carga",
}: {
  multiple?: boolean;
  archivos: File[];
  onCambio: (archivos: File[]) => void;
  titulo?: string;
  descripcion?: string;
  deshabilitada?: boolean;
  id?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function agregar(lista: FileList | null) {
    if (!lista) return;
    const validos: File[] = [];
    const rechazados: string[] = [];
    for (const archivo of Array.from(lista)) {
      const extensionOk = /\.(pdf|docx|txt)$/i.test(archivo.name);
      if (!extensionOk) rechazados.push(`${archivo.name} (formato no admitido)`);
      else if (archivo.size > MAXIMO_BYTES) rechazados.push(`${archivo.name} (supera 5 MB)`);
      else validos.push(archivo);
    }
    setAviso(rechazados.length ? `No se agregaron: ${rechazados.join(", ")}` : null);
    onCambio(multiple ? [...archivos, ...validos] : validos.slice(0, 1));
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label={titulo}
        onClick={() => !deshabilitada && input.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !deshabilitada) input.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!deshabilitada) setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          if (!deshabilitada) agregar(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
          arrastrando ? "border-marca-500 bg-marca-50" : "border-slate-300 bg-slate-50 hover:border-marca-400 hover:bg-white",
          deshabilitada && "cursor-not-allowed opacity-60",
        )}
      >
        <CloudUpload className={cn("mb-2 size-8", arrastrando ? "text-marca-600" : "text-slate-400")} />
        <p className="text-sm font-medium text-slate-700">{titulo}</p>
        <p className="mt-1 text-xs text-slate-500">{descripcion}</p>
        <input
          ref={input}
          id={id}
          type="file"
          accept={ACEPTAR_CV}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            agregar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {aviso && <p className="mt-2 text-xs text-rose-600">{aviso}</p>}
      {archivos.length > 0 && (
        <ul className="mt-3 space-y-2">
          {archivos.map((a, i) => (
            <li key={`${a.name}-${i}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="size-4 shrink-0 text-marca-600" />
                <span className="truncate">{a.name}</span>
                <span className="shrink-0 text-xs text-slate-500">{tamanoArchivo(a.size)}</span>
              </span>
              {!deshabilitada && (
                <button
                  type="button"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label={`Quitar ${a.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCambio(archivos.filter((_, j) => j !== i));
                  }}
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
