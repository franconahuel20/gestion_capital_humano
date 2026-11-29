"use client";

import { useActionState } from "react";
import { RefreshCw } from "lucide-react";
import { cambiarEstadoPostulacion, cerrarVacante, recalcularRanking } from "../acciones";
import { BotonEnviar, MensajeEstado, type EstadoAccion } from "@/components/formulario";

export function FormularioEstadoPostulacion({ idPostulacion, actual }: { idPostulacion: number; actual: string }) {
  const [estado, accion] = useActionState<EstadoAccion, FormData>(cambiarEstadoPostulacion, null);
  return (
    <form action={accion} className="flex min-w-56 flex-col gap-1.5">
      <input type="hidden" name="idPostulacion" value={idPostulacion} />
      <div className="flex gap-1.5">
        <select name="resultado" defaultValue={actual} className="input py-1 text-xs" aria-label="Nuevo estado">
          <option value="EN_PROCESO">En proceso</option>
          <option value="PRESELECCIONADO">Preseleccionar</option>
          <option value="SELECCIONADO">Seleccionar</option>
          <option value="RECHAZADO">Rechazar</option>
        </select>
        <BotonEnviar tamano="sm" variante="secundario" textoPendiente="…">
          Aplicar
        </BotonEnviar>
      </div>
      <input name="comentario" maxLength={500} placeholder="Comentario (opcional)" className="input py-1 text-xs" aria-label="Comentario del cambio" />
      {estado && <MensajeEstado estado={estado} className="py-1 text-xs" />}
    </form>
  );
}

export function BotonRecalcular({ idVacante }: { idVacante: number }) {
  const [estado, accion] = useActionState<EstadoAccion, FormData>(recalcularRanking, null);
  return (
    <form action={accion} className="flex items-center gap-2">
      <input type="hidden" name="idVacante" value={idVacante} />
      <BotonEnviar variante="secundario" textoPendiente="Recalculando…">
        <RefreshCw className="size-4" /> Recalcular ranking
      </BotonEnviar>
      {estado?.ok && <span className="text-xs text-emerald-700">{estado.ok}</span>}
      {estado?.error && <span className="text-xs text-rose-700">{estado.error}</span>}
    </form>
  );
}

export function FormularioEstadoVacante({ idVacante, estadoActual }: { idVacante: number; estadoActual: string }) {
  const [estado, accion] = useActionState<EstadoAccion, FormData>(cerrarVacante, null);
  return (
    <form action={accion} className="flex items-center gap-2">
      <input type="hidden" name="idVacante" value={idVacante} />
      <select name="estado" defaultValue={estadoActual} className="input w-40 py-1.5" aria-label="Estado de la vacante">
        <option value="ABIERTA">Abierta</option>
        <option value="EN_SELECCION">En selección</option>
        <option value="CUBIERTA">Cubierta (cerrar)</option>
        <option value="CANCELADA">Cancelada (cerrar)</option>
      </select>
      <BotonEnviar variante="secundario" textoPendiente="…">
        Cambiar estado
      </BotonEnviar>
      {estado?.error && <span className="text-xs text-rose-700">{estado.error}</span>}
    </form>
  );
}
