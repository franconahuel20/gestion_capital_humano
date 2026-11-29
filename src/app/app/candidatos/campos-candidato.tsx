import type { candidato, nivel_educativo } from "@/generated/prisma/client";

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");

/** Campos del alta/edición interna de candidatos (se usan dentro de FormularioConEstado). */
export function CamposCandidato({ candidato, niveles }: { candidato?: candidato | null; niveles: nivel_educativo[] }) {
  return (
    <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {candidato && <input type="hidden" name="idCandidato" value={candidato.id_candidato} />}
      <div>
        <label className="etiqueta" htmlFor="nombres">Nombres *</label>
        <input id="nombres" name="nombres" className="input" required maxLength={80} defaultValue={candidato?.nombres} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="apellidos">Apellidos *</label>
        <input id="apellidos" name="apellidos" className="input" required maxLength={80} defaultValue={candidato?.apellidos} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="correo">Correo *</label>
        <input id="correo" name="correo" type="email" className="input" required maxLength={120} defaultValue={candidato?.correo} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="documento">Documento</label>
        <input id="documento" name="documento" className="input" maxLength={20} defaultValue={candidato?.documento_identidad ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="telefono">Teléfono</label>
        <input id="telefono" name="telefono" className="input" maxLength={25} defaultValue={candidato?.telefono ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="ciudad">Ciudad</label>
        <input id="ciudad" name="ciudad" className="input" maxLength={80} defaultValue={candidato?.ciudad ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="fechaNacimiento">Fecha de nacimiento</label>
        <input id="fechaNacimiento" name="fechaNacimiento" type="date" className="input" defaultValue={iso(candidato?.fecha_nacimiento)} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="linkedin">LinkedIn</label>
        <input id="linkedin" name="linkedin" type="url" className="input" maxLength={200} defaultValue={candidato?.linkedin_url ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="idNivelEducativo">Nivel educativo</label>
        <select id="idNivelEducativo" name="idNivelEducativo" className="input" defaultValue={candidato?.id_nivel_educativo ?? ""}>
          <option value="">No informado</option>
          {niveles.map((n) => (
            <option key={n.id_nivel_educativo} value={n.id_nivel_educativo}>
              {n.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="etiqueta" htmlFor="aniosExperiencia">Años de experiencia *</label>
        <input id="aniosExperiencia" name="aniosExperiencia" type="number" min={0} max={40} required className="input" defaultValue={candidato?.anios_experiencia ?? 0} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="expectativaSalarial">Expectativa salarial (US$)</label>
        <input id="expectativaSalarial" name="expectativaSalarial" type="number" min={1} step="0.01" className="input" defaultValue={candidato?.expectativa_salarial?.toString() ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="disponibilidad">Disponibilidad</label>
        <select id="disponibilidad" name="disponibilidad" className="input" defaultValue={candidato?.disponibilidad ?? ""}>
          <option value="">No informada</option>
          <option value="INMEDIATA">Inmediata</option>
          <option value="QUINCE_DIAS">15 días</option>
          <option value="TREINTA_DIAS">30 días</option>
          <option value="A_CONVENIR">A convenir</option>
        </select>
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className="etiqueta" htmlFor="resumen">Resumen profesional</label>
        <textarea id="resumen" name="resumen" rows={3} maxLength={2000} className="input" defaultValue={candidato?.resumen_profesional ?? ""} />
      </div>
      <label className="inline-flex items-center gap-2 text-sm text-slate-700 sm:col-span-2 lg:col-span-3">
        <input type="checkbox" name="acepta" defaultChecked={candidato?.acepta_tratamiento_datos ?? false} />
        El candidato dio su consentimiento para el tratamiento de sus datos personales
      </label>
    </div>
  );
}
