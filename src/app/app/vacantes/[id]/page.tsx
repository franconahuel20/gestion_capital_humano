import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText, Funnel, Pencil } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { consultarRanking, hayFiltros as filtrosActivos, pesosDelPuesto, type FiltrosAts } from "@/lib/consultas";
import { etiqueta, fecha, numero } from "@/lib/formato";
import {
  BarraPuntaje,
  BotonEnlace,
  EncabezadoPagina,
  EnlaceDescarga,
  Insignia,
  Tarjeta,
  TarjetaTitulo,
  Vacio,
  claseBoton,
  tonoEstadoVacante,
  tonoResultado,
} from "@/components/ui";
import { BotonRecalcular, FormularioEstadoPostulacion, FormularioEstadoVacante } from "./controles";

export const metadata: Metadata = { title: "Ranking de la vacante" };

export default async function RankingVacante({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<FiltrosAts> }) {
  const usuario = await exigirPermiso("modulo.vacantes");
  const id = Number((await params).id);
  const f = await searchParams;

  const vacante = Number.isInteger(id)
    ? await prisma.vacante.findUnique({
        where: { id_vacante: id },
        include: {
          pregunta_vacante: { orderBy: { orden: "asc" } },
          puesto: {
            include: {
              unidad_organizativa: true,
              puesto_competencia: { include: { competencia: true } },
              palabra_clave_puesto: true,
            },
          },
        },
      })
    : null;
  if (!vacante) notFound();

  const pesos = await pesosDelPuesto(vacante.id_puesto);
  const niveles = await prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } });

  const q = f.q?.trim().slice(0, 100);
  const filas = await consultarRanking(id, f);

  const total = await prisma.postulacion.count({ where: { id_vacante: id } });
  const hayFiltros = filtrosActivos(f);
  const p = vacante.puesto;
  const exportar = new URLSearchParams({ vacante: String(id), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/vacantes", texto: "Vacantes" }}
        titulo={p.denominacion}
        descripcion={`Vacante #${vacante.id_vacante} · ${p.codigo} · ${p.unidad_organizativa.nombre} · publicada el ${fecha(vacante.fecha_apertura)}`}
        acciones={
          <>
            <Insignia tono={tonoEstadoVacante(vacante.estado)}>{etiqueta("estadoVacante", vacante.estado)}</Insignia>
            {puede(usuario, "vacantes.editar") && (
              <BotonEnlace href={`/app/vacantes/${id}/editar`} variante="secundario">
                <Pencil className="size-4" /> Editar
              </BotonEnlace>
            )}
            {puede(usuario, "candidatos.exportar") && (
              <EnlaceDescarga href={`/api/exportar/ranking?${exportar}`}>
                <Download className="size-4" /> Exportar CSV
              </EnlaceDescarga>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Tarjeta className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Cómo pondera esta vacante</h2>
          <p className="mt-1 text-xs text-slate-500">
            Pesos {pesos?.personalizado ? "personalizados del puesto" : "por defecto"}. El total es el promedio ponderado de los criterios que el puesto define.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["Educación", pesos?.peso_educacion],
              ["Experiencia", pesos?.peso_experiencia],
              ["Competencias", pesos?.peso_competencias],
              ["Palabras clave", pesos?.peso_palabras_clave],
              ["Cuestionario", pesos?.peso_cuestionario],
            ].map(([nombre, peso]) => (
              <div key={String(nombre)} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">{nombre}</p>
                <p className="text-lg font-semibold text-slate-900">{numero(peso as number)}%</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {p.palabra_clave_puesto.map((k) => (
              <Insignia key={k.id_palabra_clave} tono={k.es_excluyente ? "ambar" : "gris"} title={k.sinonimos ?? undefined}>
                {k.termino} · {k.peso}
                {k.es_excluyente ? " · excluyente" : ""}
              </Insignia>
            ))}
            {p.palabra_clave_puesto.length === 0 && <span className="text-xs text-slate-500">El puesto no tiene palabras clave configuradas.</span>}
          </div>
        </Tarjeta>
        <Tarjeta className="space-y-3 p-5">
          <p className="text-sm text-slate-600">
            <span className="text-2xl font-semibold text-slate-900">{total}</span> postulaciones · {vacante.cantidad} plaza(s) ·{" "}
            {vacante.pregunta_vacante.length} pregunta(s) de filtro
          </p>
          {puede(usuario, "vacantes.recalcular") && <BotonRecalcular idVacante={id} />}
          {puede(usuario, "vacantes.cerrar") && <FormularioEstadoVacante idVacante={id} estadoActual={vacante.estado} />}
        </Tarjeta>
      </div>

      <Tarjeta className="mb-6">
        <form className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-8" method="get">
          <div className="lg:col-span-2">
            <label className="etiqueta" htmlFor="q">Buscar en perfil y CV</label>
            <input id="q" name="q" defaultValue={q} className="input" placeholder="ej. Spring Boot, redes, José…" />
          </div>
          <div>
            <label className="etiqueta" htmlFor="min">Puntaje mínimo</label>
            <input id="min" name="min" type="number" min={0} max={100} defaultValue={f.min} className="input" />
          </div>
          <div>
            <label className="etiqueta" htmlFor="estado">Estado</label>
            <select id="estado" name="estado" defaultValue={f.estado ?? ""} className="input">
              <option value="">Todos</option>
              <option value="EN_PROCESO">En proceso</option>
              <option value="PRESELECCIONADO">Preseleccionado</option>
              <option value="SELECCIONADO">Seleccionado</option>
              <option value="RECHAZADO">Rechazado</option>
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="nivel">Nivel educativo mín.</label>
            <select id="nivel" name="nivel" defaultValue={f.nivel ?? ""} className="input">
              <option value="">Cualquiera</option>
              {niveles.map((n) => (
                <option key={n.id_nivel_educativo} value={n.orden}>
                  {n.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="exp">Años mín.</label>
            <input id="exp" name="exp" type="number" min={0} max={40} defaultValue={f.exp} className="input" />
          </div>
          <div>
            <label className="etiqueta" htmlFor="comp">Con competencia</label>
            <select id="comp" name="comp" defaultValue={f.comp ?? ""} className="input">
              <option value="">Cualquiera</option>
              {p.puesto_competencia.map((c) => (
                <option key={c.id_competencia} value={c.id_competencia}>
                  {c.competencia.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="aptos" value="1" defaultChecked={f.aptos === "1"} /> Solo aptos
            </label>
            <div className="flex gap-2">
              <button type="submit" className={claseBoton("primario", "sm")}>
                <Funnel className="size-3.5" /> Filtrar
              </button>
              {hayFiltros && (
                <Link href={`/app/vacantes/${id}`} className={claseBoton("fantasma", "sm")}>
                  Limpiar
                </Link>
              )}
            </div>
          </div>
        </form>
      </Tarjeta>

      <Tarjeta>
        <TarjetaTitulo
          titulo="Ranking ATS"
          descripcion={`${filas.length} de ${total} postulantes. Primero los que cumplen todos los requisitos excluyentes, ordenados por puntaje.`}
        />
        {filas.length === 0 ? (
          <Vacio titulo="Sin resultados" descripcion={hayFiltros ? "Ningún postulante cumple los filtros aplicados." : "Esta vacante todavía no recibió postulaciones."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th className="w-10">#</th>
                  <th>Candidato</th>
                  <th className="w-44">Puntaje total</th>
                  <th className="w-56">Detalle por criterio</th>
                  <th>Filtros ATS</th>
                  <th>Estado</th>
                  {puede(usuario, "candidatos.cambiar_estado") && <th>Acción</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((r) => (
                  <tr key={r.id_postulacion} className={r.cumple_excluyentes ? "" : "bg-rose-50/30"}>
                    <td className="text-lg font-semibold text-slate-400 tabular-nums">{r.posicion}</td>
                    <td>
                      {puede(usuario, "modulo.candidatos") ? (
                        <Link href={`/app/candidatos/${r.id_candidato}`} className="font-medium text-marca-700 hover:underline">
                          {r.nombre}
                        </Link>
                      ) : (
                        <span className="font-medium">{r.nombre}</span>
                      )}
                      <p className="text-xs text-slate-500">{r.correo}</p>
                      <p className="text-xs text-slate-500">
                        {r.nivel ?? "Nivel no informado"} · {r.anios_experiencia} año(s){r.ciudad ? ` · ${r.ciudad}` : ""}
                      </p>
                      {r.id_cv && puede(usuario, "documentos.descargar") && (
                        <a href={`/api/documentos/${r.id_cv}?ver=1`} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-marca-600 hover:underline">
                          <FileText className="size-3.5" /> Ver CV
                        </a>
                      )}
                    </td>
                    <td>
                      <BarraPuntaje valor={r.puntaje_total} />
                    </td>
                    <td className="space-y-1">
                      <BarraPuntaje compacta etiqueta="Educación" valor={r.puntaje_educacion} />
                      <BarraPuntaje compacta etiqueta="Experiencia" valor={r.puntaje_experiencia} />
                      <BarraPuntaje compacta etiqueta="Competencias" valor={r.puntaje_competencias} />
                      <BarraPuntaje compacta etiqueta="Palabras clave" valor={r.puntaje_palabras_clave} />
                      <BarraPuntaje compacta etiqueta="Cuestionario" valor={r.puntaje_cuestionario} />
                    </td>
                    <td className="max-w-72">
                      {r.cumple_excluyentes ? <Insignia tono="verde">Cumple excluyentes</Insignia> : <Insignia tono="rojo">Descartado por filtro</Insignia>}
                      {r.motivos_descarte && <p className="mt-1 text-xs text-rose-700">{r.motivos_descarte}</p>}
                      {r.palabras_encontradas && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {r.palabras_encontradas.split(", ").map((k) => (
                            <span key={k} className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                              {k}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      <Insignia tono={tonoResultado(r.resultado)}>{etiqueta("resultado", r.resultado)}</Insignia>
                      <p className="mt-1 text-xs text-slate-500">{fecha(r.fecha_postulacion)}</p>
                    </td>
                    {puede(usuario, "candidatos.cambiar_estado") && (
                      <td>
                        <FormularioEstadoPostulacion idPostulacion={r.id_postulacion} actual={r.resultado} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </>
  );
}
