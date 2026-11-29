import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { pesosDelPuesto } from "@/lib/consultas";
import { moneda } from "@/lib/formato";
import { FormularioConEstado } from "@/components/formulario";
import { BotonEnlace, DatoPerfil, EncabezadoPagina, Insignia, Tarjeta, TarjetaTitulo } from "@/components/ui";
import { eliminarPalabraClave, guardarCompetenciaPuesto, guardarPalabraClave, guardarRequisitos, quitarCompetenciaPuesto } from "../acciones";
import { EditorPesos } from "./editor-pesos";

export const metadata: Metadata = { title: "Perfil del puesto" };

export default async function PerfilPuesto({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirPermiso("modulo.puestos");
  const id = Number((await params).id);
  const p = Number.isInteger(id)
    ? await prisma.puesto.findUnique({
        where: { id_puesto: id },
        include: {
          unidad_organizativa: true,
          nivel_jerarquico: true,
          rango_salarial: true,
          tipo_contrato: true,
          puesto: true,
          unidad_competencia: { orderBy: { numeral: "asc" }, include: { elemento_competencia: { orderBy: { orden: "asc" } } } },
          responsabilidad_puesto: true,
          autoridad_puesto: true,
          condicion_trabajo: true,
          riesgo_puesto: { include: { tipo_riesgo: true } },
          estandar_desempeno: true,
          requisito_educacion: { include: { nivel_educativo: true } },
          requisito_experiencia: true,
          puesto_competencia: { include: { competencia: true }, orderBy: [{ es_indispensable: "desc" }, { nivel_requerido: "desc" }] },
          palabra_clave_puesto: { orderBy: [{ es_excluyente: "desc" }, { peso: "desc" }] },
          ocupacion_puesto: { where: { fecha_fin: null }, include: { empleado: true } },
        },
      })
    : null;
  if (!p) notFound();

  const [pesos, niveles, competencias] = await Promise.all([
    pesosDelPuesto(id),
    prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } }),
    prisma.competencia.findMany({ orderBy: { nombre: "asc" } }),
  ]);
  const configurar = puede(usuario, "puestos.configurar_ats");
  const reqEdu = p.requisito_educacion[0];
  const reqExp = p.requisito_experiencia[0];

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/puestos", texto: "Puestos" }}
        titulo={p.denominacion}
        descripcion={`${p.codigo} · N.º ${p.numero_en_manual} del manual · ${p.unidad_organizativa.nombre}`}
        acciones={
          puede(usuario, "modulo.talento") && (
            <BotonEnlace href={`/app/talento?puesto=${id}`} variante="secundario">
              <Sparkles className="size-4" /> Buscar talento
            </BotonEnlace>
          )
        }
      />

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <Tarjeta>
            <TarjetaTitulo titulo="1. Identificación y 2. Propósito" />
            <dl className="grid gap-4 p-5 sm:grid-cols-3">
              <DatoPerfil etiqueta="Nivel jerárquico">{p.nivel_jerarquico.nombre}</DatoPerfil>
              <DatoPerfil etiqueta="Superior inmediato">{p.puesto?.denominacion ?? "—"}</DatoPerfil>
              <DatoPerfil etiqueta="Plazas">
                {p.ocupacion_puesto.length} ocupadas de {p.plazas_autorizadas}
              </DatoPerfil>
              <DatoPerfil etiqueta="Rango salarial">
                {p.rango_salarial ? `${moneda(p.rango_salarial.salario_minimo)} – ${moneda(p.rango_salarial.salario_maximo)}` : "—"}
              </DatoPerfil>
              <DatoPerfil etiqueta="Relación contractual">{p.tipo_contrato?.nombre ?? "—"}</DatoPerfil>
              <DatoPerfil etiqueta="Ocupantes">{p.ocupacion_puesto.map((o) => `${o.empleado.nombres} ${o.empleado.apellidos}`).join(", ") || "Vacante"}</DatoPerfil>
            </dl>
            <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700">{p.proposito}</p>
          </Tarjeta>

          {p.unidad_competencia.length > 0 && (
            <Tarjeta>
              <TarjetaTitulo titulo="3. Unidades y elementos de competencia" />
              <ul className="space-y-3 px-5 py-4 text-sm">
                {p.unidad_competencia.map((u) => (
                  <li key={u.id_unidad_competencia}>
                    <p className="font-medium text-slate-900">
                      {u.numeral} {u.descripcion}
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
                      {u.elemento_competencia.map((e) => (
                        <li key={e.id_elemento}>
                          {e.descripcion} {e.frecuencia && <span className="text-xs text-slate-400">({e.frecuencia.toLowerCase()})</span>}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta>
              <TarjetaTitulo titulo="5. Responsabilidades y autoridad" />
              <ul className="space-y-2 px-5 py-4 text-sm text-slate-700">
                {[...p.responsabilidad_puesto.map((r) => `${r.tipo_responsabilidad.replace(/_/g, " ").toLowerCase()}: ${r.descripcion}`), ...p.autoridad_puesto.map((a) => `${a.tipo_autoridad.toLowerCase()}: ${a.descripcion}`)].map((t, i) => (
                  <li key={i} className="first-letter:uppercase">
                    {t}
                  </li>
                ))}
                {p.responsabilidad_puesto.length + p.autoridad_puesto.length === 0 && <li className="text-slate-500">Sin datos en el manual.</li>}
              </ul>
            </Tarjeta>
            <Tarjeta>
              <TarjetaTitulo titulo="6. Condiciones y 7. Riesgos" />
              <ul className="space-y-2 px-5 py-4 text-sm text-slate-700">
                {p.condicion_trabajo.map((c) => (
                  <li key={c.id_condicion}>
                    {c.ambiente.replace(/_/g, " ").toLowerCase()} · {c.porcentaje_tiempo}% {c.descripcion ? `— ${c.descripcion}` : ""}
                  </li>
                ))}
                {p.riesgo_puesto.map((r) => (
                  <li key={r.id_riesgo}>
                    Riesgo {r.tipo_riesgo.nombre.toLowerCase()}: {r.motivo} → {r.consecuencia}
                  </li>
                ))}
                {p.condicion_trabajo.length + p.riesgo_puesto.length === 0 && <li className="text-slate-500">Sin datos en el manual.</li>}
              </ul>
            </Tarjeta>
          </div>

          {p.estandar_desempeno.length > 0 && (
            <Tarjeta>
              <TarjetaTitulo titulo="9. Estándares de desempeño" />
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Estándar</th>
                    <th>Indicador</th>
                    <th>Meta</th>
                    <th className="text-right">Peso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {p.estandar_desempeno.map((e) => (
                    <tr key={e.id_estandar}>
                      <td>{e.descripcion}</td>
                      <td>{e.indicador}</td>
                      <td>{e.meta}</td>
                      <td className="text-right">{e.ponderacion?.toString()}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tarjeta>
          )}
        </div>

        <div className="space-y-6 xl:col-span-2">
          <Tarjeta>
            <TarjetaTitulo titulo="Pesos del puntaje ATS" descripcion={pesos?.personalizado ? "Personalizados para este puesto." : "Usa los pesos por defecto."} />
            <div className="p-5">
              {configurar ? (
                <EditorPesos
                  idPuesto={id}
                  iniciales={{
                    EDUCACION: pesos?.peso_educacion ?? 20,
                    EXPERIENCIA: pesos?.peso_experiencia ?? 25,
                    COMPETENCIAS: pesos?.peso_competencias ?? 30,
                    PALABRAS_CLAVE: pesos?.peso_palabras_clave ?? 15,
                    CUESTIONARIO: pesos?.peso_cuestionario ?? 10,
                  }}
                />
              ) : (
                <p className="text-sm text-slate-600">
                  Educación {pesos?.peso_educacion}% · Experiencia {pesos?.peso_experiencia}% · Competencias {pesos?.peso_competencias}% · Palabras clave{" "}
                  {pesos?.peso_palabras_clave}% · Cuestionario {pesos?.peso_cuestionario}%
                </p>
              )}
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="4.1 / 4.4 Requisitos" descripcion="El nivel obligatorio y los años mínimos funcionan como filtros excluyentes." />
            <div className="p-5">
              {configurar ? (
                <FormularioConEstado accion={guardarRequisitos} textoBoton="Guardar requisitos" variante="secundario" className="space-y-3">
                  <input type="hidden" name="idPuesto" value={id} />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="etiqueta" htmlFor="idNivelEducativo">Nivel educativo</label>
                      <select id="idNivelEducativo" name="idNivelEducativo" className="input" defaultValue={reqEdu?.id_nivel_educativo ?? ""}>
                        <option value="">Sin requisito</option>
                        {niveles.map((n) => (
                          <option key={n.id_nivel_educativo} value={n.id_nivel_educativo}>
                            {n.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="etiqueta" htmlFor="aniosMinimos">Años mínimos</label>
                      <input id="aniosMinimos" name="aniosMinimos" type="number" min={0} max={40} className="input" defaultValue={reqExp?.anios_minimos ?? 0} />
                    </div>
                  </div>
                  <input name="descripcionEducacion" className="input" placeholder="Descripción del requisito educativo" maxLength={300} defaultValue={reqEdu?.descripcion ?? ""} aria-label="Descripción del requisito educativo" />
                  <input name="descripcionExperiencia" className="input" placeholder="Descripción de la experiencia requerida" maxLength={300} defaultValue={reqExp?.descripcion ?? ""} aria-label="Descripción de la experiencia" />
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="obligatorio" defaultChecked={reqEdu?.es_obligatorio ?? true} /> El nivel educativo es obligatorio (excluyente)
                  </label>
                </FormularioConEstado>
              ) : (
                <ul className="space-y-1 text-sm text-slate-700">
                  {p.requisito_educacion.map((r) => (
                    <li key={r.id_requisito_educacion}>
                      {r.descripcion} ({r.nivel_educativo.nombre}
                      {r.es_obligatorio ? ", obligatorio" : ""})
                    </li>
                  ))}
                  {p.requisito_experiencia.map((r) => (
                    <li key={r.id_requisito_experiencia}>{r.descripcion}</li>
                  ))}
                </ul>
              )}
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="4.2 / 4.3 Competencias requeridas" descripcion="Las indispensables pesan el doble y, si faltan, descartan al candidato." />
            <ul className="divide-y divide-slate-100">
              {p.puesto_competencia.map((c) => (
                <li key={c.id_competencia} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                  <span>{c.competencia.nombre}</span>
                  <span className="flex items-center gap-1.5">
                    {c.es_indispensable && <Insignia tono="ambar">Indispensable</Insignia>}
                    <Insignia tono="marca">Nivel {c.nivel_requerido}</Insignia>
                    {configurar && (
                      <FormularioConEstado accion={quitarCompetenciaPuesto} textoBoton="Quitar" variante="fantasma" tamano="sm">
                        <input type="hidden" name="idPuesto" value={id} />
                        <input type="hidden" name="idCompetencia" value={c.id_competencia} />
                      </FormularioConEstado>
                    )}
                  </span>
                </li>
              ))}
              {p.puesto_competencia.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">El perfil no define competencias.</li>}
            </ul>
            {configurar && (
              <div className="border-t border-slate-100 p-5">
                <FormularioConEstado accion={guardarCompetenciaPuesto} textoBoton="Agregar o actualizar" variante="secundario" className="space-y-3">
                  <input type="hidden" name="idPuesto" value={id} />
                  <div className="grid grid-cols-3 gap-2">
                    <select name="idCompetencia" className="input col-span-2" defaultValue="" aria-label="Competencia">
                      <option value="">Competencia…</option>
                      {competencias.map((k) => (
                        <option key={k.id_competencia} value={k.id_competencia}>
                          {k.nombre}
                        </option>
                      ))}
                    </select>
                    <select name="nivel" className="input" defaultValue="3" aria-label="Nivel requerido">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Nivel {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="indispensable" /> Indispensable
                  </label>
                </FormularioConEstado>
              </div>
            )}
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Palabras clave del ATS" descripcion="Se buscan como palabra completa, sin distinguir tildes ni mayúsculas, en el perfil y el CV." />
            <ul className="divide-y divide-slate-100">
              {p.palabra_clave_puesto.map((k) => (
                <li key={k.id_palabra_clave} className="flex items-start justify-between gap-2 px-5 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">
                      {k.termino} <span className="text-xs font-normal text-slate-500">· peso {k.peso}</span>
                    </p>
                    {k.sinonimos && <p className="text-xs text-slate-500">Sinónimos: {k.sinonimos}</p>}
                  </div>
                  <span className="flex items-center gap-1.5">
                    {k.es_excluyente && <Insignia tono="ambar">Excluyente</Insignia>}
                    {configurar && (
                      <FormularioConEstado accion={eliminarPalabraClave} textoBoton="Quitar" variante="fantasma" tamano="sm">
                        <input type="hidden" name="idPalabraClave" value={k.id_palabra_clave} />
                      </FormularioConEstado>
                    )}
                  </span>
                </li>
              ))}
              {p.palabra_clave_puesto.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">Sin palabras clave.</li>}
            </ul>
            {configurar && (
              <div className="border-t border-slate-100 p-5">
                <FormularioConEstado accion={guardarPalabraClave} textoBoton="Agregar palabra clave" variante="secundario" className="space-y-3" limpiar>
                  <input type="hidden" name="idPuesto" value={id} />
                  <div className="grid grid-cols-3 gap-2">
                    <input name="termino" className="input col-span-2" placeholder="Término (ej. Kubernetes)" maxLength={80} required aria-label="Término" />
                    <input name="peso" type="number" min={1} max={10} defaultValue={5} className="input" aria-label="Peso" />
                  </div>
                  <input name="sinonimos" className="input" placeholder="Sinónimos separados por coma (ej. k8s, contenedores)" maxLength={300} aria-label="Sinónimos" />
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="excluyente" /> Excluyente (si falta, el candidato no cumple)
                  </label>
                </FormularioConEstado>
              </div>
            )}
          </Tarjeta>
          <p className="text-xs text-slate-500">
            Los cambios recalculan al instante el ranking de las vacantes de este puesto.{" "}
            {puede(usuario, "modulo.vacantes") && (
              <Link href="/app/vacantes" className="text-marca-600 hover:underline">
                Ver vacantes
              </Link>
            )}
          </p>
        </div>
      </div>
    </>
  );
}
