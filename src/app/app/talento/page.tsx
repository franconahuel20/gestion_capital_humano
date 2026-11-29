import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, Funnel, Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { consultarTalento, hayFiltros, pesosDelPuesto, type FiltrosAts } from "@/lib/consultas";
import { numero } from "@/lib/formato";
import { FormularioConEstado } from "@/components/formulario";
import { BarraPuntaje, EncabezadoPagina, EnlaceDescarga, Insignia, Tarjeta, TarjetaTitulo, Vacio, claseBoton } from "@/components/ui";
import { postularCandidato } from "../candidatos/acciones";

export const metadata: Metadata = { title: "Búsqueda de talento" };

export default async function Talento({ searchParams }: { searchParams: Promise<FiltrosAts & { puesto?: string }> }) {
  const usuario = await exigirPermiso("modulo.talento");
  const f = await searchParams;
  const idPuesto = Number(f.puesto) || null;

  const [puestos, configurados] = await Promise.all([
    prisma.puesto.findMany({ orderBy: { numero_en_manual: "asc" }, select: { id_puesto: true, codigo: true, denominacion: true } }),
    prisma.$queryRaw<{ id_puesto: number }[]>`
      SELECT DISTINCT id_puesto FROM (SELECT id_puesto FROM puesto_competencia UNION SELECT id_puesto FROM palabra_clave_puesto) x`,
  ]);
  const conPerfil = new Set(configurados.map((c) => c.id_puesto));

  if (!idPuesto) {
    const mejores = await prisma.$queryRaw<
      { id_puesto: number; codigo: string; puesto: string; id_candidato: number; candidato: string; puntaje_total: number; cumple_excluyentes: boolean; posicion: number }[]
    >`SELECT id_puesto, codigo, puesto, id_candidato, candidato, puntaje_total::float8, cumple_excluyentes, posicion::int
        FROM vw_mejores_candidatos_puesto WHERE posicion <= 3 ORDER BY codigo, posicion`;
    const grupos = new Map<number, typeof mejores>();
    for (const m of mejores) grupos.set(m.id_puesto, [...(grupos.get(m.id_puesto) ?? []), m]);

    return (
      <>
        <EncabezadoPagina
          titulo="Búsqueda de talento"
          descripcion="El ATS pondera a toda la base de candidatos contra cada puesto del manual, aunque no se hayan postulado. Elegí un puesto para ver el ranking completo y filtrarlo."
        />
        <Tarjeta className="mb-6 p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="min-w-72 flex-1">
              <label className="etiqueta" htmlFor="puesto">Puesto</label>
              <select id="puesto" name="puesto" className="input" defaultValue="">
                <option value="">Elegí un puesto…</option>
                {puestos.map((p) => (
                  <option key={p.id_puesto} value={p.id_puesto}>
                    {p.codigo} · {p.denominacion}
                    {conPerfil.has(p.id_puesto) ? "" : " (sin perfil ATS)"}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className={claseBoton("primario")}>
              <Sparkles className="size-4" /> Buscar talento
            </button>
          </form>
        </Tarjeta>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">Top 3 por puesto con perfil ATS</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...grupos.entries()].map(([id, lista]) => (
            <Tarjeta key={id}>
              <TarjetaTitulo
                titulo={
                  <Link href={`/app/talento?puesto=${id}`} className="hover:text-marca-700">
                    {lista[0].puesto}
                  </Link>
                }
                descripcion={lista[0].codigo}
              />
              <ol className="space-y-3 p-5">
                {lista.map((m) => (
                  <li key={m.id_candidato}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">
                        {m.posicion}. {m.candidato}
                      </span>
                      {!m.cumple_excluyentes && <Insignia tono="ambar">parcial</Insignia>}
                    </div>
                    <BarraPuntaje valor={m.puntaje_total} />
                  </li>
                ))}
              </ol>
            </Tarjeta>
          ))}
        </div>
      </>
    );
  }

  const puesto = await prisma.puesto.findUnique({
    where: { id_puesto: idPuesto },
    include: { puesto_competencia: { include: { competencia: true } }, palabra_clave_puesto: true, unidad_organizativa: true },
  });
  if (!puesto) return <Vacio titulo="Puesto inexistente" />;

  const [filas, pesos, niveles, vacantes] = await Promise.all([
    consultarTalento(idPuesto, f),
    pesosDelPuesto(idPuesto),
    prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } }),
    prisma.vacante.findMany({ where: { id_puesto: idPuesto, estado: { in: ["ABIERTA", "EN_SELECCION"] } }, orderBy: { fecha_apertura: "desc" } }),
  ]);
  const exportar = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const postular = puede(usuario, "candidatos.editar") && vacantes.length > 0;

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/talento", texto: "Todos los puestos" }}
        titulo={`Talento para ${puesto.denominacion}`}
        descripcion={`${puesto.codigo} · ${puesto.unidad_organizativa.nombre} · Pesos: educación ${numero(pesos?.peso_educacion)}%, experiencia ${numero(pesos?.peso_experiencia)}%, competencias ${numero(pesos?.peso_competencias)}%, palabras clave ${numero(pesos?.peso_palabras_clave)}% (sin cuestionario).`}
        acciones={
          puede(usuario, "talento.exportar") && (
            <EnlaceDescarga href={`/api/exportar/talento?${exportar}`}>
              <Download className="size-4" /> Exportar CSV
            </EnlaceDescarga>
          )
        }
      />
      {!conPerfil.has(idPuesto) && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Este puesto todavía no tiene competencias ni palabras clave: el ranking solo considera educación y experiencia. Configuralo en Puestos y perfil ATS.
        </div>
      )}

      <Tarjeta className="mb-6">
        <form method="get" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-8">
          <input type="hidden" name="puesto" value={idPuesto} />
          <div className="lg:col-span-2">
            <label className="etiqueta" htmlFor="q">Buscar en perfil y CV</label>
            <input id="q" name="q" defaultValue={f.q} className="input" />
          </div>
          <div>
            <label className="etiqueta" htmlFor="min">Puntaje mín.</label>
            <input id="min" name="min" type="number" min={0} max={100} defaultValue={f.min} className="input" />
          </div>
          <div>
            <label className="etiqueta" htmlFor="nivel">Nivel mín.</label>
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
            <label className="etiqueta" htmlFor="comp">Competencia</label>
            <select id="comp" name="comp" defaultValue={f.comp ?? ""} className="input">
              <option value="">Cualquiera</option>
              {puesto.puesto_competencia.map((c) => (
                <option key={c.id_competencia} value={c.id_competencia}>
                  {c.competencia.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="disp">Disponibilidad</label>
            <select id="disp" name="disp" defaultValue={f.disp ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="INMEDIATA">Inmediata</option>
              <option value="QUINCE_DIAS">15 días</option>
              <option value="TREINTA_DIAS">30 días</option>
              <option value="A_CONVENIR">A convenir</option>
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
              {hayFiltros(f) && (
                <Link href={`/app/talento?puesto=${idPuesto}`} className={claseBoton("fantasma", "sm")}>
                  Limpiar
                </Link>
              )}
            </div>
          </div>
        </form>
      </Tarjeta>

      <Tarjeta>
        <TarjetaTitulo titulo="Ranking de la base de talento" descripcion={`${filas.length} candidato(s). Los que cumplen todos los excluyentes aparecen primero.`} />
        {filas.length === 0 ? (
          <Vacio titulo="Ningún candidato cumple los filtros" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th className="w-10">#</th>
                  <th>Candidato</th>
                  <th className="w-44">Puntaje</th>
                  <th className="w-52">Detalle</th>
                  <th>Filtros ATS</th>
                  <th>Proceso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((r) => (
                  <tr key={r.id_candidato} className={r.cumple_excluyentes ? "" : "bg-amber-50/30"}>
                    <td className="text-lg font-semibold text-slate-400 tabular-nums">{r.posicion}</td>
                    <td>
                      <Link href={`/app/candidatos/${r.id_candidato}`} className="font-medium text-marca-700 hover:underline">
                        {r.nombre}
                      </Link>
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
                    </td>
                    <td className="max-w-72">
                      {r.cumple_excluyentes ? <Insignia tono="verde">Cumple excluyentes</Insignia> : <Insignia tono="ambar">No cumple todo</Insignia>}
                      {r.motivos_descarte && <p className="mt-1 text-xs text-amber-800">{r.motivos_descarte}</p>}
                      {r.palabras_encontradas && <p className="mt-1 text-xs text-emerald-700">{r.palabras_encontradas}</p>}
                    </td>
                    <td className="min-w-56">
                      {r.postulado ? (
                        <Insignia tono="violeta">Ya postulado al puesto</Insignia>
                      ) : postular ? (
                        <FormularioConEstado accion={postularCandidato} textoBoton="Postular" variante="secundario" tamano="sm" className="space-y-1.5">
                          <input type="hidden" name="idCandidato" value={r.id_candidato} />
                          <select name="idVacante" className="input py-1 text-xs" defaultValue={vacantes[0]?.id_vacante} aria-label="Vacante">
                            {vacantes.map((v) => (
                              <option key={v.id_vacante} value={v.id_vacante}>
                                Vacante #{v.id_vacante}
                              </option>
                            ))}
                          </select>
                        </FormularioConEstado>
                      ) : (
                        <span className="text-xs text-slate-500">{vacantes.length === 0 ? "Sin vacante abierta" : "—"}</span>
                      )}
                    </td>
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
