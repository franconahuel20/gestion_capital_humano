import type { Metadata } from "next";
import Link from "next/link";
import { Download, Funnel, UserPlus } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { etiqueta, fecha, numero } from "@/lib/formato";
import { BotonEnlace, EncabezadoPagina, EnlaceDescarga, Insignia, Paginacion, Tarjeta, Vacio, claseBoton } from "@/components/ui";

export const metadata: Metadata = { title: "Candidatos" };

const POR_PAGINA = 20;
const ORIGENES = ["FORMULARIO", "CARGA_CV", "CARGA_INTERNA", "EMPLEADO_INTERNO"];

interface Filtros {
  q?: string;
  nivel?: string;
  origen?: string;
  ciudad?: string;
  pagina?: string;
}

interface Fila {
  id_candidato: number;
  nombre: string;
  correo: string;
  ciudad: string | null;
  nivel: string | null;
  anios_experiencia: number;
  origen: string;
  fecha_registro: Date;
  postulaciones: number;
  documentos: number;
  mejor_puntaje: number | null;
}

export default async function Candidatos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const usuario = await exigirPermiso("modulo.candidatos");
  const f = await searchParams;
  const pagina = Math.max(1, Number(f.pagina) || 1);

  const condiciones: Prisma.Sql[] = [Prisma.sql`TRUE`];
  const q = f.q?.trim().slice(0, 100);
  if (q) {
    condiciones.push(Prisma.sql`(fn_normalizar(c.nombres || ' ' || c.apellidos || ' ' || c.correo || ' ' || COALESCE(c.documento_identidad, ''))
                                  LIKE '%' || fn_normalizar(${q}) || '%'
                                OR EXISTS (SELECT 1 FROM documento_candidato d WHERE d.id_candidato = c.id_candidato
                                           AND d.busqueda @@ websearch_to_tsquery('spanish', ${q})))`);
  }
  if (f.nivel && Number.isInteger(Number(f.nivel))) condiciones.push(Prisma.sql`COALESCE(ne.orden, 0) >= ${Number(f.nivel)}`);
  if (f.origen && ORIGENES.includes(f.origen)) condiciones.push(Prisma.sql`c.origen::text = ${f.origen}`);
  if (f.ciudad?.trim()) condiciones.push(Prisma.sql`fn_normalizar(c.ciudad) LIKE '%' || fn_normalizar(${f.ciudad.trim()}) || '%'`);
  const donde = Prisma.join(condiciones, " AND ");

  const [[{ total }], filas, niveles] = await Promise.all([
    prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM candidato c LEFT JOIN nivel_educativo ne ON ne.id_nivel_educativo = c.id_nivel_educativo WHERE ${donde}`,
    prisma.$queryRaw<Fila[]>`
      SELECT c.id_candidato, c.nombres || ' ' || c.apellidos AS nombre, c.correo, c.ciudad, ne.nombre AS nivel,
             c.anios_experiencia::int, c.origen::text, c.fecha_registro,
             (SELECT count(*)::int FROM postulacion p WHERE p.id_candidato = c.id_candidato) AS postulaciones,
             (SELECT count(*)::int FROM documento_candidato d WHERE d.id_candidato = c.id_candidato) AS documentos,
             (SELECT max(p.puntaje_seleccion)::float8 FROM postulacion p WHERE p.id_candidato = c.id_candidato) AS mejor_puntaje
      FROM candidato c
      LEFT JOIN nivel_educativo ne ON ne.id_nivel_educativo = c.id_nivel_educativo
      WHERE ${donde}
      ORDER BY c.fecha_registro DESC, c.id_candidato DESC
      LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`,
    prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } }),
  ]);

  const crearHref = (p: number) => {
    const params = new URLSearchParams(Object.entries({ ...f, pagina: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `/app/candidatos?${params}`;
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Candidatos"
        descripcion="Base de talento: personas que se postularon por el portal, subieron su CV o fueron cargadas por RRHH."
        acciones={
          <>
            {puede(usuario, "candidatos.exportar") && (
              <EnlaceDescarga href="/api/exportar/candidatos">
                <Download className="size-4" /> Exportar CSV
              </EnlaceDescarga>
            )}
            {puede(usuario, "candidatos.crear") && (
              <BotonEnlace href="/app/candidatos/nuevo">
                <UserPlus className="size-4" /> Nuevo candidato
              </BotonEnlace>
            )}
          </>
        }
      />

      <Tarjeta className="mb-6">
        <form method="get" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="etiqueta" htmlFor="q">Nombre, correo, documento o texto del CV</label>
            <input id="q" name="q" defaultValue={q} className="input" />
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
            <label className="etiqueta" htmlFor="origen">Origen</label>
            <select id="origen" name="origen" defaultValue={f.origen ?? ""} className="input">
              <option value="">Todos</option>
              {ORIGENES.map((o) => (
                <option key={o} value={o}>
                  {etiqueta("origen", o)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="etiqueta" htmlFor="ciudad">Ciudad</label>
              <input id="ciudad" name="ciudad" defaultValue={f.ciudad} className="input" />
            </div>
            <button type="submit" className={claseBoton("primario")} aria-label="Filtrar">
              <Funnel className="size-4" />
            </button>
          </div>
        </form>
      </Tarjeta>

      <Tarjeta>
        {filas.length === 0 ? (
          <Vacio titulo="No se encontraron candidatos" descripcion="Probá con otros filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Candidato</th>
                  <th>Perfil</th>
                  <th>Origen</th>
                  <th className="text-right">Postulaciones</th>
                  <th className="text-right">Mejor puntaje</th>
                  <th>Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((c) => (
                  <tr key={c.id_candidato}>
                    <td>
                      <Link href={`/app/candidatos/${c.id_candidato}`} className="font-medium text-marca-700 hover:underline">
                        {c.nombre}
                      </Link>
                      <p className="text-xs text-slate-500">{c.correo}</p>
                    </td>
                    <td className="text-xs text-slate-600">
                      {c.nivel ?? "Nivel no informado"}
                      <br />
                      {c.anios_experiencia} año(s){c.ciudad ? ` · ${c.ciudad}` : ""} · {c.documentos} doc.
                    </td>
                    <td>
                      <Insignia tono={c.origen === "EMPLEADO_INTERNO" ? "violeta" : c.origen === "CARGA_CV" ? "azul" : "gris"}>{etiqueta("origen", c.origen)}</Insignia>
                    </td>
                    <td className="text-right tabular-nums">{c.postulaciones}</td>
                    <td className="text-right font-semibold tabular-nums">{c.mejor_puntaje === null ? "—" : numero(c.mejor_puntaje, 1)}</td>
                    <td className="whitespace-nowrap text-xs">{fecha(c.fecha_registro)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion pagina={pagina} totalPaginas={Math.ceil(total / POR_PAGINA)} crearHref={crearHref} />
      </Tarjeta>
    </>
  );
}
