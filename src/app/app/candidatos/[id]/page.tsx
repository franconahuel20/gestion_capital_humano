import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Eye, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { codigoPostulacion } from "@/lib/candidatos";
import { etiqueta, fecha, fechaHora, moneda, numero, tamanoArchivo } from "@/lib/formato";
import { FormularioConEstado } from "@/components/formulario";
import { CargadorCv } from "@/components/cargador-cv";
import {
  BarraPuntaje,
  BotonEnlace,
  DatoPerfil,
  EncabezadoPagina,
  Insignia,
  Tarjeta,
  TarjetaTitulo,
  Vacio,
  claseBoton,
  tonoResultado,
} from "@/components/ui";
import { eliminarCandidato, eliminarDocumento, guardarCompetenciaCandidato, postularCandidato, quitarCompetenciaCandidato } from "../acciones";

export const metadata: Metadata = { title: "Perfil del candidato" };

export default async function PerfilCandidato({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirPermiso("modulo.candidatos");
  const id = Number((await params).id);
  const c = Number.isInteger(id)
    ? await prisma.candidato.findUnique({
        where: { id_candidato: id },
        include: {
          nivel_educativo: true,
          empleado: true,
          candidato_formacion: { include: { nivel_educativo: true }, orderBy: { id_nivel_educativo: "desc" } },
          candidato_experiencia: { orderBy: { fecha_inicio: "desc" } },
          candidato_competencia: { include: { competencia: true }, orderBy: { nivel: "desc" } },
          documento_candidato: {
            orderBy: { fecha_carga: "desc" },
            select: { id_documento: true, nombre_archivo: true, tipo_mime: true, tamano_bytes: true, tipo_documento: true, fecha_carga: true, texto_extraido: true },
          },
          postulacion: {
            orderBy: { fecha_postulacion: "desc" },
            include: {
              vacante: { include: { puesto: true } },
              ponderacion_postulacion: true,
              historial_postulacion: { orderBy: { id_historial: "asc" }, include: { usuario: { select: { nombre_completo: true } } } },
            },
          },
        },
      })
    : null;
  if (!c) notFound();

  const [mejoresPuestos, competencias, vacantesAbiertas] = await Promise.all([
    prisma.$queryRaw<{ id_puesto: number; denominacion: string; codigo: string; puntaje_total: number; cumple_excluyentes: boolean }[]>`
      SELECT m.id_puesto, p.denominacion, p.codigo, m.puntaje_total::float8, m.cumple_excluyentes
      FROM vw_puntaje_candidato_puesto m JOIN puesto p ON p.id_puesto = m.id_puesto
      WHERE m.id_candidato = ${id} AND m.perfil_configurado
      ORDER BY m.cumple_excluyentes DESC, m.puntaje_total DESC LIMIT 5`,
    prisma.competencia.findMany({ orderBy: { nombre: "asc" } }),
    prisma.vacante.findMany({
      where: { estado: { in: ["ABIERTA", "EN_SELECCION"] }, postulacion: { none: { id_candidato: id } } },
      include: { puesto: true },
      orderBy: { fecha_apertura: "desc" },
    }),
  ]);

  const editar = puede(usuario, "candidatos.editar");

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/candidatos", texto: "Candidatos" }}
        titulo={`${c.nombres} ${c.apellidos}`}
        descripcion={
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3.5" /> {c.correo}
            </span>
            {c.telefono && (
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" /> {c.telefono}
              </span>
            )}
            {c.ciudad && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" /> {c.ciudad}
              </span>
            )}
            {c.linkedin_url && (
              <a href={c.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-marca-600 hover:underline">
                LinkedIn
              </a>
            )}
          </span>
        }
        acciones={
          <>
            <Insignia tono="azul">{etiqueta("origen", c.origen)}</Insignia>
            {c.acepta_tratamiento_datos ? <Insignia tono="verde">Consentimiento de datos</Insignia> : <Insignia tono="ambar">Sin consentimiento</Insignia>}
            {editar && (
              <BotonEnlace href={`/app/candidatos/${id}/editar`} variante="secundario">
                <Pencil className="size-4" /> Editar
              </BotonEnlace>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Tarjeta>
            <TarjetaTitulo titulo="Perfil" />
            <dl className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <DatoPerfil etiqueta="Nivel educativo">{c.nivel_educativo?.nombre ?? "No informado"}</DatoPerfil>
              <DatoPerfil etiqueta="Experiencia">{c.anios_experiencia} año(s)</DatoPerfil>
              <DatoPerfil etiqueta="Expectativa">{moneda(c.expectativa_salarial)}</DatoPerfil>
              <DatoPerfil etiqueta="Disponibilidad">{etiqueta("disponibilidad", c.disponibilidad)}</DatoPerfil>
              <DatoPerfil etiqueta="Documento">{c.documento_identidad ?? "—"}</DatoPerfil>
              <DatoPerfil etiqueta="Nacimiento">{fecha(c.fecha_nacimiento)}</DatoPerfil>
              <DatoPerfil etiqueta="Registro">{fechaHora(c.fecha_registro)}</DatoPerfil>
              <DatoPerfil etiqueta="Empleado interno">{c.empleado ? `${c.empleado.legajo}` : "No"}</DatoPerfil>
            </dl>
            {c.resumen_profesional && <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700">{c.resumen_profesional}</p>}
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Postulaciones" descripcion="Puntaje ATS guardado y trazabilidad de cada cambio de estado." />
            {c.postulacion.length === 0 ? (
              <Vacio titulo="Todavía no se postuló a ninguna vacante" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {c.postulacion.map((p) => (
                  <li key={p.id_postulacion} className="space-y-2 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <Link href={`/app/vacantes/${p.id_vacante}`} className="font-medium text-marca-700 hover:underline">
                          {p.vacante.puesto.denominacion}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {codigoPostulacion(p.id_postulacion)} · vacante #{p.id_vacante} · {fecha(p.fecha_postulacion)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.ponderacion_postulacion && !p.ponderacion_postulacion.cumple_excluyentes && <Insignia tono="rojo">No cumple excluyentes</Insignia>}
                        <Insignia tono={tonoResultado(p.resultado)}>{etiqueta("resultado", p.resultado)}</Insignia>
                      </div>
                    </div>
                    <BarraPuntaje valor={p.puntaje_seleccion === null ? null : Number(p.puntaje_seleccion)} />
                    {p.ponderacion_postulacion?.motivos_descarte && <p className="text-xs text-rose-700">{p.ponderacion_postulacion.motivos_descarte}</p>}
                    <ol className="mt-2 space-y-1 border-l-2 border-slate-100 pl-3 text-xs text-slate-600">
                      {p.historial_postulacion.map((h) => (
                        <li key={h.id_historial}>
                          <span className="font-medium">{etiqueta("resultado", h.resultado_nuevo)}</span> · {fechaHora(h.fecha)} ·{" "}
                          {h.usuario?.nombre_completo ?? "Portal / sistema"}
                          {h.comentario ? ` — ${h.comentario}` : ""}
                        </li>
                      ))}
                    </ol>
                  </li>
                ))}
              </ul>
            )}
            {editar && vacantesAbiertas.length > 0 && (
              <div className="border-t border-slate-100 p-5">
                <FormularioConEstado accion={postularCandidato} textoBoton="Postular" variante="secundario" className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="idCandidato" value={id} />
                  <div className="min-w-64 flex-1">
                    <label className="etiqueta" htmlFor="idVacante">Postular a una vacante abierta</label>
                    <select id="idVacante" name="idVacante" className="input" defaultValue="">
                      <option value="">Elegí una vacante…</option>
                      {vacantesAbiertas.map((v) => (
                        <option key={v.id_vacante} value={v.id_vacante}>
                          #{v.id_vacante} · {v.puesto.denominacion}
                        </option>
                      ))}
                    </select>
                  </div>
                </FormularioConEstado>
              </div>
            )}
          </Tarjeta>

          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta>
              <TarjetaTitulo titulo="Formación" />
              <ul className="divide-y divide-slate-100 text-sm">
                {c.candidato_formacion.length === 0 && <li className="px-5 py-4 text-slate-500">Sin datos.</li>}
                {c.candidato_formacion.map((f) => (
                  <li key={f.id_formacion} className="px-5 py-3">
                    <p className="font-medium text-slate-800">{f.titulo}</p>
                    <p className="text-xs text-slate-500">
                      {f.institucion ?? "—"} · {f.nivel_educativo.nombre} · {f.en_curso ? "en curso" : (f.anio_egreso ?? "—")}
                    </p>
                  </li>
                ))}
              </ul>
            </Tarjeta>
            <Tarjeta>
              <TarjetaTitulo titulo="Experiencia" />
              <ul className="divide-y divide-slate-100 text-sm">
                {c.candidato_experiencia.length === 0 && <li className="px-5 py-4 text-slate-500">Sin datos.</li>}
                {c.candidato_experiencia.map((x) => (
                  <li key={x.id_experiencia} className="px-5 py-3">
                    <p className="font-medium text-slate-800">
                      {x.cargo} · {x.empresa}
                    </p>
                    <p className="text-xs text-slate-500">
                      {fecha(x.fecha_inicio)} – {x.fecha_fin ? fecha(x.fecha_fin) : "actualidad"}
                    </p>
                    {x.descripcion && <p className="mt-1 text-xs text-slate-600">{x.descripcion}</p>}
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </div>
        </div>

        <div className="space-y-6">
          <Tarjeta>
            <TarjetaTitulo titulo="Puestos donde mejor encaja" descripcion="Matriz de talento sobre los puestos con perfil ATS configurado." />
            <ul className="space-y-3 p-5">
              {mejoresPuestos.map((m) => (
                <li key={m.id_puesto}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{m.denominacion}</span>
                    {!m.cumple_excluyentes && <Insignia tono="ambar">parcial</Insignia>}
                  </div>
                  <BarraPuntaje valor={m.puntaje_total} />
                </li>
              ))}
            </ul>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Competencias" descripcion="Declaradas, extraídas del CV o evaluadas por RRHH (1 a 5)." />
            <ul className="divide-y divide-slate-100">
              {c.candidato_competencia.map((cc) => (
                <li key={cc.id_competencia} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate">{cc.competencia.nombre}</p>
                    <p className="text-[11px] text-slate-500">{cc.origen === "EXTRAIDA_CV" ? "Extraída del CV" : cc.origen === "EVALUADA" ? "Evaluada por RRHH" : "Declarada"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Insignia tono="marca">Nivel {cc.nivel}</Insignia>
                    {editar && (
                      <FormularioConEstado accion={quitarCompetenciaCandidato} textoBoton="Quitar" variante="fantasma" tamano="sm">
                        <input type="hidden" name="idCandidato" value={id} />
                        <input type="hidden" name="idCompetencia" value={cc.id_competencia} />
                      </FormularioConEstado>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {editar && (
              <div className="border-t border-slate-100 p-5">
                <FormularioConEstado accion={guardarCompetenciaCandidato} textoBoton="Evaluar" variante="secundario" className="space-y-3">
                  <input type="hidden" name="idCandidato" value={id} />
                  <div className="grid grid-cols-3 gap-2">
                    <select name="idCompetencia" className="input col-span-2" defaultValue="" aria-label="Competencia">
                      <option value="">Competencia…</option>
                      {competencias.map((k) => (
                        <option key={k.id_competencia} value={k.id_competencia}>
                          {k.nombre}
                        </option>
                      ))}
                    </select>
                    <select name="nivel" className="input" defaultValue="3" aria-label="Nivel">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Nivel {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </FormularioConEstado>
              </div>
            )}
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Documentos" />
            <ul className="divide-y divide-slate-100">
              {c.documento_candidato.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">Sin documentos.</li>}
              {c.documento_candidato.map((d) => (
                <li key={d.id_documento} className="px-5 py-3 text-sm">
                  <p className="truncate font-medium text-slate-800">{d.nombre_archivo}</p>
                  <p className="text-xs text-slate-500">
                    {etiqueta("tipoDocumento", d.tipo_documento)} · {tamanoArchivo(d.tamano_bytes)} · {fechaHora(d.fecha_carga)} ·{" "}
                    {numero(d.texto_extraido?.length ?? 0)} caracteres leídos
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {puede(usuario, "documentos.descargar") && (
                      <>
                        {["application/pdf", "text/plain"].includes(d.tipo_mime) && (
                          <a href={`/api/documentos/${d.id_documento}?ver=1`} target="_blank" rel="noopener" className={claseBoton("secundario", "sm")}>
                            <Eye className="size-3.5" /> Ver
                          </a>
                        )}
                        <a href={`/api/documentos/${d.id_documento}`} className={claseBoton("secundario", "sm")}>
                          <Download className="size-3.5" /> Descargar
                        </a>
                      </>
                    )}
                    {puede(usuario, "documentos.eliminar") && (
                      <FormularioConEstado accion={eliminarDocumento} textoBoton="Eliminar" variante="fantasma" tamano="sm" confirmar={`¿Eliminar ${d.nombre_archivo}?`}>
                        <input type="hidden" name="idDocumento" value={d.id_documento} />
                      </FormularioConEstado>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {puede(usuario, "documentos.subir") && (
              <div className="border-t border-slate-100 p-5">
                <CargadorCv idCandidato={id} compacto />
              </div>
            )}
          </Tarjeta>

          {puede(usuario, "candidatos.eliminar") && (
            <Tarjeta className="border-rose-200 p-5">
              <h2 className="text-sm font-semibold text-rose-700">Eliminar candidato</h2>
              <p className="mt-1 mb-3 text-xs text-slate-600">Borra el perfil, sus documentos y todas sus postulaciones. No se puede deshacer.</p>
              <FormularioConEstado
                accion={eliminarCandidato}
                textoBoton="Eliminar definitivamente"
                variante="peligro"
                tamano="sm"
                confirmar={`¿Eliminar a ${c.nombres} ${c.apellidos} con todas sus postulaciones y documentos? Esta acción no se puede deshacer.`}
              >
                <input type="hidden" name="idCandidato" value={id} />
              </FormularioConEstado>
            </Tarjeta>
          )}
        </div>
      </div>
    </>
  );
}
