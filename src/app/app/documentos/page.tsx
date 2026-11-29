import type { Metadata } from "next";
import Link from "next/link";
import { Download, Eye, FileText, FileType, LayoutGrid, List, Search } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { cn, etiqueta, fechaHora, tamanoArchivo } from "@/lib/formato";
import { CargadorCv } from "@/components/cargador-cv";
import { FormularioConEstado } from "@/components/formulario";
import { EncabezadoPagina, Insignia, Paginacion, Tarjeta, TarjetaTitulo, Vacio, claseBoton } from "@/components/ui";
import { eliminarDocumento } from "../candidatos/acciones";

export const metadata: Metadata = { title: "Repositorio de CV" };

const POR_PAGINA = 24;

interface Documento {
  id_documento: number;
  id_candidato: number;
  candidato: string;
  correo: string;
  nombre_archivo: string;
  tipo_mime: string;
  tipo_documento: string;
  tamano_bytes: number;
  fecha_carga: Date;
  caracteres: number;
  fragmento: string | null;
}

function Icono({ mime }: { mime: string }) {
  const color = mime === "application/pdf" ? "text-rose-600 bg-rose-50" : mime.includes("word") ? "text-sky-600 bg-sky-50" : "text-slate-600 bg-slate-100";
  const Comp = mime === "application/pdf" ? FileText : FileType;
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-lg", color)}>
      <Comp className="size-5" />
    </span>
  );
}

/** El fragmento llega con «» alrededor de las coincidencias: se resaltan sin HTML crudo. */
function Fragmento({ texto }: { texto: string }) {
  const partes = texto.split(/(«[^»]*»)/g);
  return (
    <p className="mt-2 line-clamp-3 text-xs text-slate-600">
      {partes.map((p, i) =>
        p.startsWith("«") ? (
          <mark key={i} className="rounded bg-amber-100 px-0.5 text-slate-900">
            {p.slice(1, -1)}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

function Acciones({ d, descargar, borrar }: { d: Documento; descargar: boolean; borrar: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {descargar && ["application/pdf", "text/plain"].includes(d.tipo_mime) && (
        <a href={`/api/documentos/${d.id_documento}?ver=1`} target="_blank" rel="noopener" className={claseBoton("secundario", "sm")} title="Ver">
          <Eye className="size-3.5" />
        </a>
      )}
      {descargar && (
        <a href={`/api/documentos/${d.id_documento}`} className={claseBoton("secundario", "sm")} title="Descargar">
          <Download className="size-3.5" />
        </a>
      )}
      {borrar && (
        <FormularioConEstado accion={eliminarDocumento} textoBoton="Eliminar" variante="fantasma" tamano="sm" confirmar={`¿Eliminar ${d.nombre_archivo}?`}>
          <input type="hidden" name="idDocumento" value={d.id_documento} />
        </FormularioConEstado>
      )}
    </div>
  );
}

export default async function Documentos({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tipo?: string; vacante?: string; vista?: string; pagina?: string }>;
}) {
  const usuario = await exigirPermiso("modulo.documentos");
  const f = await searchParams;
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const vista = f.vista === "lista" ? "lista" : "grilla";
  const q = f.q?.trim().slice(0, 100) ?? "";

  const condiciones: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (q) {
    condiciones.push(Prisma.sql`(d.busqueda @@ websearch_to_tsquery('spanish', ${q})
      OR fn_normalizar(d.nombre_archivo || ' ' || c.nombres || ' ' || c.apellidos || ' ' || c.correo) LIKE '%' || fn_normalizar(${q}) || '%')`);
  }
  if (f.tipo && ["CV", "CERTIFICADO", "CARTA_PRESENTACION", "OTRO"].includes(f.tipo)) condiciones.push(Prisma.sql`d.tipo_documento::text = ${f.tipo}`);
  if (f.vacante && Number.isInteger(Number(f.vacante))) {
    condiciones.push(Prisma.sql`EXISTS (SELECT 1 FROM postulacion p WHERE p.id_candidato = d.id_candidato AND p.id_vacante = ${Number(f.vacante)})`);
  }
  const donde = Prisma.join(condiciones, " AND ");

  const [[{ total, bytes }], documentos, vacantes] = await Promise.all([
    prisma.$queryRaw<{ total: number; bytes: number }[]>`
      SELECT count(*)::int AS total, COALESCE(sum(d.tamano_bytes), 0)::float8 AS bytes
      FROM documento_candidato d JOIN candidato c ON c.id_candidato = d.id_candidato WHERE ${donde}`,
    prisma.$queryRaw<Documento[]>`
      SELECT d.id_documento, d.id_candidato, c.nombres || ' ' || c.apellidos AS candidato, c.correo, d.nombre_archivo, d.tipo_mime,
             d.tipo_documento::text, d.tamano_bytes, d.fecha_carga, length(COALESCE(d.texto_extraido, ''))::int AS caracteres,
             CASE WHEN ${q} <> '' AND d.busqueda @@ websearch_to_tsquery('spanish', ${q})
                  THEN ts_headline('spanish', d.texto_extraido, websearch_to_tsquery('spanish', ${q}),
                                   'StartSel=«, StopSel=», MaxWords=22, MinWords=10, MaxFragments=2, FragmentDelimiter=" … "')
             END AS fragmento
      FROM documento_candidato d
      JOIN candidato c ON c.id_candidato = d.id_candidato
      WHERE ${donde}
      ORDER BY d.fecha_carga DESC, d.id_documento DESC
      LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`,
    prisma.vacante.findMany({ where: { estado: { in: ["ABIERTA", "EN_SELECCION"] } }, include: { puesto: true }, orderBy: { fecha_apertura: "desc" } }),
  ]);

  const params = (extra: Record<string, string>) =>
    `/app/documentos?${new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v) as [string, string][])}`;
  const descargar = puede(usuario, "documentos.descargar");
  const borrar = puede(usuario, "documentos.eliminar");


  return (
    <>
      <EncabezadoPagina
        titulo="Repositorio de CV"
        descripcion="Todos los currículums y documentos de los candidatos, con búsqueda de texto completo en su contenido. Al subir un CV el sistema crea o actualiza al candidato y recalcula su puntaje."
      />

      {puede(usuario, "documentos.subir") && (
        <Tarjeta className="mb-6">
          <TarjetaTitulo titulo="Subir CV" descripcion="Arrastrá uno o varios archivos. Si el correo del CV ya existe, se asocia a ese candidato." />
          <div className="p-5">
            <CargadorCv vacantes={vacantes.map((v) => ({ id: v.id_vacante, nombre: `#${v.id_vacante} · ${v.puesto.denominacion}` }))} />
          </div>
        </Tarjeta>
      )}

      <Tarjeta className="mb-4">
        <form method="get" className="flex flex-wrap items-end gap-3 p-4">
          <input type="hidden" name="vista" value={vista} />
          <div className="min-w-64 flex-1">
            <label className="etiqueta" htmlFor="q">Buscar dentro de los CV</label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
              <input id="q" name="q" defaultValue={q} className="input pl-9" placeholder='ej. "control de calidad" java -python' />
            </div>
          </div>
          <div>
            <label className="etiqueta" htmlFor="tipo">Tipo</label>
            <select id="tipo" name="tipo" defaultValue={f.tipo ?? ""} className="input">
              <option value="">Todos</option>
              <option value="CV">CV</option>
              <option value="CARTA_PRESENTACION">Carta de presentación</option>
              <option value="CERTIFICADO">Certificado</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="vacante">Postulantes a</label>
            <select id="vacante" name="vacante" defaultValue={f.vacante ?? ""} className="input">
              <option value="">Cualquier vacante</option>
              {vacantes.map((v) => (
                <option key={v.id_vacante} value={v.id_vacante}>
                  #{v.id_vacante} · {v.puesto.denominacion}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={claseBoton("primario")}>
            Buscar
          </button>
          <div className="ml-auto flex gap-1 rounded-lg border border-slate-200 p-0.5">
            <Link href={params({ vista: "grilla", pagina: "" })} className={cn("rounded-md p-1.5", vista === "grilla" ? "bg-slate-100 text-slate-900" : "text-slate-500")} aria-label="Vista de grilla">
              <LayoutGrid className="size-4" />
            </Link>
            <Link href={params({ vista: "lista", pagina: "" })} className={cn("rounded-md p-1.5", vista === "lista" ? "bg-slate-100 text-slate-900" : "text-slate-500")} aria-label="Vista de lista">
              <List className="size-4" />
            </Link>
          </div>
        </form>
      </Tarjeta>

      <p className="mb-3 text-sm text-slate-500">
        {total} documento(s) · {tamanoArchivo(bytes)}
        {q ? ` · resultados para “${q}”` : ""}
      </p>

      {documentos.length === 0 ? (
        <Tarjeta>
          <Vacio titulo="No hay documentos que coincidan" />
        </Tarjeta>
      ) : vista === "grilla" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {documentos.map((d) => (
            <Tarjeta key={d.id_documento} className="flex flex-col p-4">
              <div className="flex items-start gap-3">
                <Icono mime={d.tipo_mime} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900" title={d.nombre_archivo}>
                    {d.nombre_archivo}
                  </p>
                  <Link href={`/app/candidatos/${d.id_candidato}`} className="block truncate text-xs text-marca-700 hover:underline">
                    {d.candidato}
                  </Link>
                  <p className="text-[11px] text-slate-500">
                    {tamanoArchivo(d.tamano_bytes)} · {fechaHora(d.fecha_carga)}
                  </p>
                </div>
              </div>
              {d.fragmento && <Fragmento texto={d.fragmento} />}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <Insignia>{etiqueta("tipoDocumento", d.tipo_documento)}</Insignia>
                <Acciones d={d} descargar={descargar} borrar={borrar} />
              </div>
            </Tarjeta>
          ))}
        </div>
      ) : (
        <Tarjeta>
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Archivo</th>
                  <th>Candidato</th>
                  <th>Tipo</th>
                  <th className="text-right">Tamaño</th>
                  <th>Cargado</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documentos.map((d) => (
                  <tr key={d.id_documento}>
                    <td>
                      <span className="font-medium">{d.nombre_archivo}</span>
                      {d.fragmento && <Fragmento texto={d.fragmento} />}
                    </td>
                    <td>
                      <Link href={`/app/candidatos/${d.id_candidato}`} className="text-marca-700 hover:underline">
                        {d.candidato}
                      </Link>
                    </td>
                    <td>{etiqueta("tipoDocumento", d.tipo_documento)}</td>
                    <td className="text-right whitespace-nowrap">{tamanoArchivo(d.tamano_bytes)}</td>
                    <td className="whitespace-nowrap text-xs">{fechaHora(d.fecha_carga)}</td>
                    <td>
                      <Acciones d={d} descargar={descargar} borrar={borrar} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      )}
      {total > POR_PAGINA && (
        <Tarjeta className="mt-4">
          <Paginacion pagina={pagina} totalPaginas={Math.ceil(total / POR_PAGINA)} crearHref={(p) => params({ pagina: String(p) })} />
        </Tarjeta>
      )}
    </>
  );
}
