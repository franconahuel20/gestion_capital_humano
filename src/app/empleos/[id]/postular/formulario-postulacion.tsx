"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, FileUp, Plus, Trash } from "lucide-react";
import { ZonaCarga } from "@/components/zona-carga";
import { Aviso, Tarjeta, TarjetaTitulo, claseBoton } from "@/components/ui";
import { cn } from "@/lib/formato";

export interface PreguntaFormulario {
  id: number;
  texto: string;
  tipo: "SI_NO" | "NUMERO" | "TEXTO";
}
export interface CompetenciaFormulario {
  id: number;
  nombre: string;
  requerida: boolean;
}

interface Formacion {
  idNivelEducativo: string;
  titulo: string;
  institucion: string;
  anioEgreso: string;
  enCurso: boolean;
}
interface Experiencia {
  empresa: string;
  cargo: string;
  fechaInicio: string;
  fechaFin: string;
  descripcion: string;
}

const FORMACION_VACIA: Formacion = { idNivelEducativo: "", titulo: "", institucion: "", anioEgreso: "", enCurso: false };
const EXPERIENCIA_VACIA: Experiencia = { empresa: "", cargo: "", fechaInicio: "", fechaFin: "", descripcion: "" };

export function FormularioPostulacion({
  idVacante,
  niveles,
  competencias,
  preguntas,
}: {
  idVacante: number;
  niveles: { id: number; nombre: string }[];
  competencias: CompetenciaFormulario[];
  preguntas: PreguntaFormulario[];
}) {
  const router = useRouter();
  const [modo, setModo] = useState<"formulario" | "cv">("formulario");
  const [datos, setDatos] = useState<Record<string, string>>({});
  const [formacion, setFormacion] = useState<Formacion[]>([{ ...FORMACION_VACIA }]);
  const [experiencia, setExperiencia] = useState<Experiencia[]>([]);
  const [niveles_comp, setNivelesComp] = useState<Record<number, string>>({});
  const [respuestas, setRespuestas] = useState<Record<number, string>>({});
  const [archivos, setArchivos] = useState<File[]>([]);
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verTodas, setVerTodas] = useState(false);

  const campo = (nombre: string) => ({
    id: nombre,
    name: nombre,
    value: datos[nombre] ?? "",
    onChange: (e: { target: { value: string } }) => setDatos((d) => ({ ...d, [nombre]: e.target.value })),
  });

  const requeridas = competencias.filter((c) => c.requerida);
  const otras = competencias.filter((c) => !c.requerida);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (modo === "cv" && archivos.length === 0) {
      setError("Adjuntá tu CV para postularte con esta modalidad.");
      return;
    }
    setEnviando(true);
    const payload = {
      modo,
      idVacante,
      ...datos,
      formacion:
        modo === "formulario"
          ? formacion.filter((f) => f.titulo.trim() && f.idNivelEducativo).map((f) => ({ ...f, anioEgreso: f.anioEgreso || undefined }))
          : [],
      experiencia: modo === "formulario" ? experiencia.filter((x) => x.empresa.trim() && x.cargo.trim() && x.fechaInicio) : [],
      competencias:
        modo === "formulario"
          ? Object.entries(niveles_comp)
              .filter(([, n]) => n)
              .map(([id, nivel]) => ({ idCompetencia: Number(id), nivel: Number(nivel) }))
          : [],
      respuestas: Object.entries(respuestas)
        .filter(([, r]) => r.trim())
        .map(([id, respuesta]) => ({ idPregunta: Number(id), respuesta })),
      aceptaDatos: acepta,
    };
    const cuerpo = new FormData();
    cuerpo.append("datos", JSON.stringify(payload));
    if (archivos[0]) cuerpo.append("cv", archivos[0]);

    try {
      const respuesta = await fetch("/api/postulaciones", { method: "POST", body: cuerpo });
      const json = (await respuesta.json()) as { codigo?: string; error?: string };
      if (!respuesta.ok || !json.codigo) {
        setError(json.error ?? "No se pudo registrar la postulación.");
        setEnviando(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push(`/empleos/gracias?codigo=${encodeURIComponent(json.codigo)}`);
    } catch {
      setError("No se pudo conectar con el servidor. Intentá de nuevo.");
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-6" noValidate={false}>
      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Modalidad de postulación">
        {[
          { valor: "formulario" as const, titulo: "Completar formulario", texto: "Cargás tu formación, experiencia y competencias. Podés adjuntar tu CV.", Icono: ClipboardList },
          { valor: "cv" as const, titulo: "Solo subir mi CV", texto: "Subís tu CV y el sistema detecta tu perfil automáticamente.", Icono: FileUp },
        ].map(({ valor, titulo, texto, Icono }) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={modo === valor}
            onClick={() => setModo(valor)}
            className={cn(
              "flex items-start gap-3 rounded-xl border-2 bg-white p-4 text-left transition-colors",
              modo === valor ? "border-marca-500 ring-4 ring-marca-500/10" : "border-slate-200 hover:border-slate-300",
            )}
          >
            <Icono className={cn("mt-0.5 size-5", modo === valor ? "text-marca-600" : "text-slate-400")} />
            <span>
              <span className="block text-sm font-semibold text-slate-900">{titulo}</span>
              <span className="mt-0.5 block text-xs text-slate-500">{texto}</span>
            </span>
          </button>
        ))}
      </div>

      <Tarjeta>
        <TarjetaTitulo titulo="Datos personales" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <label className="etiqueta" htmlFor="nombres">Nombres *</label>
            <input className="input" required maxLength={80} {...campo("nombres")} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="apellidos">Apellidos *</label>
            <input className="input" required maxLength={80} {...campo("apellidos")} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="correo">Correo electrónico *</label>
            <input className="input" type="email" required maxLength={120} {...campo("correo")} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="telefono">Teléfono</label>
            <input className="input" maxLength={25} {...campo("telefono")} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="documento">Documento de identidad</label>
            <input className="input" maxLength={20} {...campo("documento")} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="ciudad">Ciudad</label>
            <input className="input" maxLength={80} {...campo("ciudad")} />
          </div>
          {modo === "formulario" && (
            <>
              <div>
                <label className="etiqueta" htmlFor="fechaNacimiento">Fecha de nacimiento</label>
                <input className="input" type="date" {...campo("fechaNacimiento")} />
              </div>
              <div>
                <label className="etiqueta" htmlFor="linkedin">Perfil de LinkedIn</label>
                <input className="input" type="url" placeholder="https://www.linkedin.com/in/..." {...campo("linkedin")} />
              </div>
            </>
          )}
          {/* Campo trampa para bots: oculto a las personas */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="sitioWeb">Sitio web</label>
            <input tabIndex={-1} autoComplete="off" {...campo("sitioWeb")} />
          </div>
        </div>
      </Tarjeta>

      {modo === "formulario" && (
        <>
          <Tarjeta>
            <TarjetaTitulo titulo="Perfil profesional" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div>
                <label className="etiqueta" htmlFor="idNivelEducativo">Máximo nivel educativo *</label>
                <select className="input" required {...campo("idNivelEducativo")}>
                  <option value="">Seleccioná…</option>
                  {niveles.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="etiqueta" htmlFor="aniosExperiencia">Años de experiencia laboral *</label>
                <input className="input" type="number" min={0} max={40} required {...campo("aniosExperiencia")} />
              </div>
              <div>
                <label className="etiqueta" htmlFor="expectativaSalarial">Expectativa salarial (US$)</label>
                <input className="input" type="number" min={1} step="0.01" {...campo("expectativaSalarial")} />
              </div>
              <div>
                <label className="etiqueta" htmlFor="disponibilidad">Disponibilidad</label>
                <select className="input" {...campo("disponibilidad")}>
                  <option value="">Seleccioná…</option>
                  <option value="INMEDIATA">Inmediata</option>
                  <option value="QUINCE_DIAS">En 15 días</option>
                  <option value="TREINTA_DIAS">En 30 días</option>
                  <option value="A_CONVENIR">A convenir</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="etiqueta" htmlFor="resumen">Resumen profesional</label>
                <textarea className="input" rows={3} maxLength={2000} placeholder="Contanos en pocas líneas tu experiencia y fortalezas." {...campo("resumen")} />
              </div>
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo
              titulo="Formación académica"
              acciones={
                <button type="button" className={claseBoton("secundario", "sm")} onClick={() => setFormacion((f) => [...f, { ...FORMACION_VACIA }])} disabled={formacion.length >= 10}>
                  <Plus className="size-3.5" /> Agregar
                </button>
              }
            />
            <div className="space-y-4 p-5">
              {formacion.map((f, i) => (
                <div key={i} className="grid gap-3 rounded-lg border border-slate-100 p-3 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label className="etiqueta" htmlFor={`f-nivel-${i}`}>Nivel</label>
                    <select id={`f-nivel-${i}`} className="input" value={f.idNivelEducativo} onChange={(e) => setFormacion((l) => l.map((x, j) => (j === i ? { ...x, idNivelEducativo: e.target.value } : x)))}>
                      <option value="">…</option>
                      {niveles.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="etiqueta" htmlFor={`f-titulo-${i}`}>Título</label>
                    <input id={`f-titulo-${i}`} className="input" maxLength={150} value={f.titulo} onChange={(e) => setFormacion((l) => l.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)))} />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="etiqueta" htmlFor={`f-inst-${i}`}>Institución</label>
                    <input id={`f-inst-${i}`} className="input" maxLength={150} value={f.institucion} onChange={(e) => setFormacion((l) => l.map((x, j) => (j === i ? { ...x, institucion: e.target.value } : x)))} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="etiqueta" htmlFor={`f-anio-${i}`}>Egreso</label>
                    <input id={`f-anio-${i}`} className="input" type="number" min={1950} max={2100} disabled={f.enCurso} value={f.anioEgreso} onChange={(e) => setFormacion((l) => l.map((x, j) => (j === i ? { ...x, anioEgreso: e.target.value } : x)))} />
                  </div>
                  <div className="flex items-center justify-between sm:col-span-12">
                    <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                      <input type="checkbox" checked={f.enCurso} onChange={(e) => setFormacion((l) => l.map((x, j) => (j === i ? { ...x, enCurso: e.target.checked, anioEgreso: "" } : x)))} />
                      En curso
                    </label>
                    {formacion.length > 1 && (
                      <button type="button" className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline" onClick={() => setFormacion((l) => l.filter((_, j) => j !== i))}>
                        <Trash className="size-3.5" /> Quitar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo
              titulo="Experiencia laboral"
              descripcion="Empezá por la más reciente."
              acciones={
                <button type="button" className={claseBoton("secundario", "sm")} onClick={() => setExperiencia((x) => [...x, { ...EXPERIENCIA_VACIA }])} disabled={experiencia.length >= 10}>
                  <Plus className="size-3.5" /> Agregar
                </button>
              }
            />
            <div className="space-y-4 p-5">
              {experiencia.length === 0 && <p className="text-sm text-slate-500">Todavía no agregaste experiencias.</p>}
              {experiencia.map((x, i) => (
                <div key={i} className="grid gap-3 rounded-lg border border-slate-100 p-3 sm:grid-cols-2">
                  <div>
                    <label className="etiqueta" htmlFor={`x-empresa-${i}`}>Empresa</label>
                    <input id={`x-empresa-${i}`} className="input" maxLength={150} value={x.empresa} onChange={(e) => setExperiencia((l) => l.map((y, j) => (j === i ? { ...y, empresa: e.target.value } : y)))} />
                  </div>
                  <div>
                    <label className="etiqueta" htmlFor={`x-cargo-${i}`}>Cargo</label>
                    <input id={`x-cargo-${i}`} className="input" maxLength={150} value={x.cargo} onChange={(e) => setExperiencia((l) => l.map((y, j) => (j === i ? { ...y, cargo: e.target.value } : y)))} />
                  </div>
                  <div>
                    <label className="etiqueta" htmlFor={`x-desde-${i}`}>Desde</label>
                    <input id={`x-desde-${i}`} className="input" type="date" value={x.fechaInicio} onChange={(e) => setExperiencia((l) => l.map((y, j) => (j === i ? { ...y, fechaInicio: e.target.value } : y)))} />
                  </div>
                  <div>
                    <label className="etiqueta" htmlFor={`x-hasta-${i}`}>Hasta (vacío si es tu trabajo actual)</label>
                    <input id={`x-hasta-${i}`} className="input" type="date" value={x.fechaFin} onChange={(e) => setExperiencia((l) => l.map((y, j) => (j === i ? { ...y, fechaFin: e.target.value } : y)))} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="etiqueta" htmlFor={`x-desc-${i}`}>Tareas y logros</label>
                    <textarea id={`x-desc-${i}`} className="input" rows={2} maxLength={2000} value={x.descripcion} onChange={(e) => setExperiencia((l) => l.map((y, j) => (j === i ? { ...y, descripcion: e.target.value } : y)))} />
                  </div>
                  <div className="text-right sm:col-span-2">
                    <button type="button" className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline" onClick={() => setExperiencia((l) => l.filter((_, j) => j !== i))}>
                      <Trash className="size-3.5" /> Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Competencias" descripcion="Autoevaluá tu nivel: 1 básico, 3 intermedio, 5 experto. Dejá en blanco las que no tengas." />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {[...requeridas, ...(verTodas ? otras : [])].map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2">
                  <label htmlFor={`comp-${c.id}`} className="text-sm text-slate-700">
                    {c.nombre}
                    {c.requerida && <span className="ml-1 text-xs text-marca-600">(requerida)</span>}
                  </label>
                  <select id={`comp-${c.id}`} className="input w-28" value={niveles_comp[c.id] ?? ""} onChange={(e) => setNivelesComp((m) => ({ ...m, [c.id]: e.target.value }))}>
                    <option value="">—</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        Nivel {n}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {otras.length > 0 && (
              <div className="px-5 pb-5">
                <button type="button" className="text-sm font-medium text-marca-600 hover:underline" onClick={() => setVerTodas((v) => !v)}>
                  {verTodas ? "Mostrar solo las requeridas" : `Agregar otras competencias (${otras.length})`}
                </button>
              </div>
            )}
          </Tarjeta>
        </>
      )}

      {preguntas.length > 0 && (
        <Tarjeta>
          <TarjetaTitulo titulo="Preguntas de la vacante" />
          <div className="space-y-4 p-5">
            {preguntas.map((p) => (
              <div key={p.id}>
                <p className="etiqueta">
                  {p.texto} {p.tipo !== "TEXTO" && "*"}
                </p>
                {p.tipo === "SI_NO" && (
                  <div className="flex gap-4">
                    {["SI", "NO"].map((op) => (
                      <label key={op} className="inline-flex items-center gap-2 text-sm">
                        <input type="radio" name={`pregunta-${p.id}`} value={op} required checked={respuestas[p.id] === op} onChange={() => setRespuestas((r) => ({ ...r, [p.id]: op }))} />
                        {op === "SI" ? "Sí" : "No"}
                      </label>
                    ))}
                  </div>
                )}
                {p.tipo === "NUMERO" && (
                  <input aria-label={p.texto} className="input max-w-40" type="number" min={0} step="any" required value={respuestas[p.id] ?? ""} onChange={(e) => setRespuestas((r) => ({ ...r, [p.id]: e.target.value }))} />
                )}
                {p.tipo === "TEXTO" && (
                  <textarea aria-label={p.texto} className="input" rows={2} maxLength={500} value={respuestas[p.id] ?? ""} onChange={(e) => setRespuestas((r) => ({ ...r, [p.id]: e.target.value }))} />
                )}
              </div>
            ))}
          </div>
        </Tarjeta>
      )}

      <Tarjeta>
        <TarjetaTitulo
          titulo={modo === "cv" ? "Tu CV *" : "Adjuntar CV (opcional)"}
          descripcion={modo === "cv" ? "Leemos tu CV para detectar formación, experiencia y competencias." : "Si lo adjuntás, el ATS también analiza su contenido."}
        />
        <div className="p-5">
          <ZonaCarga archivos={archivos} onCambio={setArchivos} id="cv" />
        </div>
      </Tarjeta>

      <div className="space-y-4">
        <label className="flex items-start gap-3 text-sm text-slate-600">
          <input id="aceptaDatos" type="checkbox" className="mt-1" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} required />
          <span>
            Acepto que mis datos personales y mi CV se usen para este y otros procesos de selección, y declaro que la información es verídica. *
          </span>
        </label>
        <button type="submit" className={claseBoton("primario", "md", "w-full sm:w-auto")} disabled={enviando}>
          {enviando ? "Enviando postulación…" : "Enviar postulación"}
        </button>
      </div>
    </form>
  );
}
