"use client";

import { useActionState, useState } from "react";
import { guardarPesos } from "../acciones";
import { BotonEnviar, MensajeEstado, type EstadoAccion } from "@/components/formulario";
import { cn } from "@/lib/formato";

const CRITERIOS = [
  ["EDUCACION", "Educación"],
  ["EXPERIENCIA", "Experiencia"],
  ["COMPETENCIAS", "Competencias"],
  ["PALABRAS_CLAVE", "Palabras clave"],
  ["CUESTIONARIO", "Cuestionario"],
] as const;

export function EditorPesos({ idPuesto, iniciales }: { idPuesto: number; iniciales: Record<string, number> }) {
  const [estado, accion] = useActionState<EstadoAccion, FormData>(guardarPesos, null);
  const [valores, setValores] = useState<Record<string, number>>(iniciales);
  const suma = Object.values(valores).reduce((s, v) => s + (Number(v) || 0), 0);

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="idPuesto" value={idPuesto} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {CRITERIOS.map(([clave, nombre]) => (
          <div key={clave}>
            <label className="etiqueta" htmlFor={`peso-${clave}`}>{nombre}</label>
            <div className="relative">
              <input
                id={`peso-${clave}`}
                name={clave}
                type="number"
                min={0}
                max={100}
                step="1"
                className="input pr-7"
                value={valores[clave] ?? 0}
                onChange={(e) => setValores((v) => ({ ...v, [clave]: Number(e.target.value) }))}
              />
              <span className="pointer-events-none absolute top-2 right-3 text-sm text-slate-400">%</span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn("text-sm font-medium", suma === 100 ? "text-emerald-700" : "text-rose-700")}>Suma: {suma}%</span>
        <BotonEnviar disabled={suma !== 100} textoPendiente="Guardando…">
          Guardar pesos
        </BotonEnviar>
        <button type="submit" name="restablecer" value="1" className="text-sm font-medium text-slate-600 hover:underline">
          Restablecer por defecto
        </button>
      </div>
      <MensajeEstado estado={estado} />
    </form>
  );
}
