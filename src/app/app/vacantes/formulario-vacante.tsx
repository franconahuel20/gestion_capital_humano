"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash } from "lucide-react";
import { guardarVacante } from "./acciones";
import { BotonEnviar, MensajeEstado, type EstadoAccion } from "@/components/formulario";
import { Tarjeta, TarjetaTitulo, claseBoton } from "@/components/ui";

export interface PreguntaEditable {
  id?: number;
  texto: string;
  tipo: "SI_NO" | "NUMERO" | "TEXTO";
  respuestaEsperada: string;
  esExcluyente: boolean;
  peso: number;
}

export interface VacanteEditable {
  idVacante?: number;
  idPuesto: string;
  fechaApertura: string;
  fechaCierre: string;
  cantidad: string;
  tipoReclutamiento: string;
  estado: string;
  preguntas: PreguntaEditable[];
}

const PREGUNTA_NUEVA: PreguntaEditable = { texto: "", tipo: "SI_NO", respuestaEsperada: "SI", esExcluyente: false, peso: 2 };

export function FormularioVacante({ inicial, puestos }: { inicial: VacanteEditable; puestos: { id: number; nombre: string }[] }) {
  const [estado, accion] = useActionState<EstadoAccion, FormData>(guardarVacante, null);
  const [preguntas, setPreguntas] = useState<PreguntaEditable[]>(inicial.preguntas);

  const actualizar = (i: number, cambio: Partial<PreguntaEditable>) =>
    setPreguntas((l) => l.map((p, j) => (j === i ? { ...p, ...cambio } : p)));
  const mover = (i: number, delta: number) =>
    setPreguntas((l) => {
      const copia = [...l];
      const [p] = copia.splice(i, 1);
      copia.splice(i + delta, 0, p);
      return copia;
    });

  return (
    <form action={accion} className="space-y-6">
      {inicial.idVacante && <input type="hidden" name="idVacante" value={inicial.idVacante} />}
      <input type="hidden" name="preguntas" value={JSON.stringify(preguntas)} />
      <MensajeEstado estado={estado} />

      <Tarjeta>
        <TarjetaTitulo titulo="Datos de la vacante" />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="etiqueta" htmlFor="idPuesto">Puesto *</label>
            <select id="idPuesto" name="idPuesto" className="input" defaultValue={inicial.idPuesto} required>
              <option value="">Seleccioná el puesto del manual…</option>
              {puestos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="fechaApertura">Fecha de apertura *</label>
            <input id="fechaApertura" name="fechaApertura" type="date" className="input" defaultValue={inicial.fechaApertura} required />
          </div>
          <div>
            <label className="etiqueta" htmlFor="fechaCierre">Fecha de cierre</label>
            <input id="fechaCierre" name="fechaCierre" type="date" className="input" defaultValue={inicial.fechaCierre} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="cantidad">Plazas a cubrir *</label>
            <input id="cantidad" name="cantidad" type="number" min={1} className="input" defaultValue={inicial.cantidad} required />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tipoReclutamiento">Reclutamiento *</label>
            <select id="tipoReclutamiento" name="tipoReclutamiento" className="input" defaultValue={inicial.tipoReclutamiento}>
              <option value="EXTERNO">Externo</option>
              <option value="INTERNO">Interno</option>
              <option value="MIXTO">Mixto</option>
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="estado">Estado *</label>
            <select id="estado" name="estado" className="input" defaultValue={inicial.estado}>
              <option value="ABIERTA">Abierta</option>
              <option value="EN_SELECCION">En selección</option>
              <option value="CUBIERTA">Cubierta</option>
              <option value="CANCELADA">Cancelada</option>
            </select>
          </div>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TarjetaTitulo
          titulo="Cuestionario de filtro (ATS)"
          descripcion="Las preguntas excluyentes descartan a quien no responda lo esperado. Las numéricas exigen un valor mínimo."
          acciones={
            <button type="button" className={claseBoton("secundario", "sm")} onClick={() => setPreguntas((l) => [...l, { ...PREGUNTA_NUEVA }])} disabled={preguntas.length >= 20}>
              <Plus className="size-3.5" /> Agregar pregunta
            </button>
          }
        />
        <div className="space-y-3 p-5">
          {preguntas.length === 0 && <p className="text-sm text-slate-500">Sin preguntas: la vacante se pondera solo con el perfil del puesto.</p>}
          {preguntas.map((p, i) => (
            <div key={i} className="grid gap-3 rounded-lg border border-slate-200 p-3 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <label className="etiqueta" htmlFor={`p-texto-${i}`}>Pregunta {i + 1}</label>
                <input id={`p-texto-${i}`} className="input" value={p.texto} maxLength={300} onChange={(e) => actualizar(i, { texto: e.target.value })} />
              </div>
              <div className="lg:col-span-2">
                <label className="etiqueta" htmlFor={`p-tipo-${i}`}>Tipo</label>
                <select
                  id={`p-tipo-${i}`}
                  className="input"
                  value={p.tipo}
                  onChange={(e) => {
                    const tipo = e.target.value as PreguntaEditable["tipo"];
                    actualizar(i, { tipo, respuestaEsperada: tipo === "SI_NO" ? "SI" : tipo === "NUMERO" ? "1" : "" });
                  }}
                >
                  <option value="SI_NO">Sí / No</option>
                  <option value="NUMERO">Número (mínimo)</option>
                  <option value="TEXTO">Texto libre</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className="etiqueta" htmlFor={`p-esperada-${i}`}>Esperado</label>
                {p.tipo === "SI_NO" ? (
                  <select id={`p-esperada-${i}`} className="input" value={p.respuestaEsperada} onChange={(e) => actualizar(i, { respuestaEsperada: e.target.value })}>
                    <option value="SI">Sí</option>
                    <option value="NO">No</option>
                  </select>
                ) : (
                  <input
                    id={`p-esperada-${i}`}
                    className="input"
                    disabled={p.tipo === "TEXTO"}
                    value={p.tipo === "TEXTO" ? "" : p.respuestaEsperada}
                    placeholder={p.tipo === "TEXTO" ? "No se pondera" : "Mínimo"}
                    onChange={(e) => actualizar(i, { respuestaEsperada: e.target.value })}
                  />
                )}
              </div>
              <div className="lg:col-span-1">
                <label className="etiqueta" htmlFor={`p-peso-${i}`}>Peso</label>
                <input id={`p-peso-${i}`} className="input" type="number" min={0} max={10} disabled={p.tipo === "TEXTO"} value={p.tipo === "TEXTO" ? 0 : p.peso} onChange={(e) => actualizar(i, { peso: Number(e.target.value) })} />
              </div>
              <div className="flex items-end justify-between gap-2 lg:col-span-2">
                <label className="mb-2 inline-flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" disabled={p.tipo === "TEXTO"} checked={p.tipo !== "TEXTO" && p.esExcluyente} onChange={(e) => actualizar(i, { esExcluyente: e.target.checked })} />
                  Excluyente
                </label>
                <div className="mb-1 flex gap-1">
                  <button type="button" className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === preguntas.length - 1} onClick={() => mover(i, 1)} aria-label="Bajar">
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className="rounded p-1 text-rose-600 hover:bg-rose-50" onClick={() => setPreguntas((l) => l.filter((_, j) => j !== i))} aria-label="Quitar pregunta">
                    <Trash className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Tarjeta>

      <div className="flex justify-end">
        <BotonEnviar textoPendiente="Guardando vacante…">{inicial.idVacante ? "Guardar cambios" : "Publicar vacante"}</BotonEnviar>
      </div>
    </form>
  );
}
