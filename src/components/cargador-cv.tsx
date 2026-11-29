"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";
import { ZonaCarga } from "@/components/zona-carga";
import { claseBoton } from "@/components/ui";
import { cn } from "@/lib/formato";

interface Resultado {
  candidato?: string;
  correo?: string;
  candidatoNuevo?: boolean;
  idCandidato?: number;
  idPostulacion?: number | null;
  puntaje?: number | null;
  advertencias?: string[];
  error?: string;
}

interface Item {
  archivo: File;
  progreso: number;
  estado: "pendiente" | "subiendo" | "ok" | "error";
  resultado?: Resultado;
}

/** Sube un archivo con XMLHttpRequest para poder mostrar el progreso (fetch no lo informa). */
function subir(archivo: File, extra: Record<string, string>, alProgreso: (p: number) => void): Promise<{ status: number; json: Resultado }> {
  return new Promise((resolve) => {
    const datos = new FormData();
    datos.append("archivo", archivo);
    Object.entries(extra).forEach(([k, v]) => v && datos.append(k, v));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/documentos");
    xhr.upload.onprogress = (e) => e.lengthComputable && alProgreso(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let json: Resultado = {};
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = { error: "Respuesta inválida del servidor." };
      }
      resolve({ status: xhr.status, json });
    };
    xhr.onerror = () => resolve({ status: 0, json: { error: "Error de red." } });
    xhr.send(datos);
  });
}

/**
 * Carga de uno o varios CV estilo "unidad de Drive": arrastrar, ver el avance
 * de cada archivo y el resultado (candidato creado o asociado, puntaje).
 */
export function CargadorCv({
  idCandidato,
  vacantes = [],
  compacto = false,
}: {
  idCandidato?: number;
  vacantes?: { id: number; nombre: string }[];
  compacto?: boolean;
}) {
  const router = useRouter();
  const [archivos, setArchivos] = useState<File[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [idVacante, setIdVacante] = useState("");
  const [trabajando, setTrabajando] = useState(false);

  async function iniciar() {
    const cola: Item[] = archivos.map((archivo) => ({ archivo, progreso: 0, estado: "pendiente" }));
    setItems(cola);
    setArchivos([]);
    setTrabajando(true);
    for (let i = 0; i < cola.length; i++) {
      setItems((l) => l.map((it, j) => (j === i ? { ...it, estado: "subiendo" } : it)));
      const { status, json } = await subir(cola[i].archivo, { idCandidato: idCandidato ? String(idCandidato) : "", idVacante }, (p) =>
        setItems((l) => l.map((it, j) => (j === i ? { ...it, progreso: p } : it))),
      );
      setItems((l) => l.map((it, j) => (j === i ? { ...it, progreso: 100, estado: status === 201 ? "ok" : "error", resultado: json } : it)));
    }
    setTrabajando(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <ZonaCarga
        multiple={!idCandidato}
        archivos={archivos}
        onCambio={setArchivos}
        deshabilitada={trabajando}
        id={idCandidato ? `cv-candidato-${idCandidato}` : "cv-repositorio"}
        titulo={idCandidato ? "Arrastrá un documento del candidato" : "Arrastrá uno o varios CV"}
        descripcion={
          idCandidato
            ? "PDF, DOCX o TXT · hasta 5 MB · se agrega al perfil y se recalcula su puntaje"
            : "PDF, DOCX o TXT · hasta 5 MB c/u · se detectan nombre, correo, nivel, experiencia y competencias"
        }
      />
      {!compacto && vacantes.length > 0 && (
        <div className="max-w-md">
          <label className="etiqueta" htmlFor="vacante-destino">Postular automáticamente a (opcional)</label>
          <select id="vacante-destino" className="input" value={idVacante} onChange={(e) => setIdVacante(e.target.value)} disabled={trabajando}>
            <option value="">No postular, solo guardar en la base de talento</option>
            {vacantes.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nombre}
              </option>
            ))}
          </select>
        </div>
      )}
      <button type="button" className={claseBoton("primario")} disabled={archivos.length === 0 || trabajando} onClick={iniciar}>
        {trabajando ? "Procesando…" : `Subir ${archivos.length || ""} archivo${archivos.length === 1 ? "" : "s"}`}
      </button>

      {items.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {items.map((it, i) => (
            <li key={`${it.archivo.name}-${i}`} className="px-4 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  {it.estado === "ok" && <CircleCheck className="size-4 shrink-0 text-emerald-600" />}
                  {it.estado === "error" && <CircleX className="size-4 shrink-0 text-rose-600" />}
                  {(it.estado === "subiendo" || it.estado === "pendiente") && (
                    <LoaderCircle className={cn("size-4 shrink-0 text-slate-400", it.estado === "subiendo" && "animate-spin")} />
                  )}
                  <span className="truncate font-medium">{it.archivo.name}</span>
                </span>
                <span className="text-xs text-slate-500 tabular-nums">{it.progreso}%</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                <div className={cn("h-1.5 rounded-full transition-all", it.estado === "error" ? "bg-rose-500" : "bg-marca-500")} style={{ width: `${it.progreso}%` }} />
              </div>
              {it.resultado?.error && <p className="mt-1 text-xs text-rose-700">{it.resultado.error}</p>}
              {it.estado === "ok" && it.resultado && (
                <p className="mt-1 text-xs text-slate-600">
                  {it.resultado.candidatoNuevo ? "Candidato creado: " : "Asociado a: "}
                  <a href={`/app/candidatos/${it.resultado.idCandidato}`} className="font-medium text-marca-700 hover:underline">
                    {it.resultado.candidato}
                  </a>{" "}
                  ({it.resultado.correo})
                  {it.resultado.puntaje !== null && it.resultado.puntaje !== undefined && ` · puntaje en la vacante: ${it.resultado.puntaje.toFixed(1)}`}
                  {it.resultado.advertencias?.map((a) => (
                    <span key={a} className="block text-amber-700">
                      {a}
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
