import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, KeyRound, Pencil, Plus } from "lucide-react";
import { exigirPermiso } from "@/lib/auth/session";
import { leerFilas, metaTabla } from "@/lib/explorador";
import { cn, numero } from "@/lib/formato";
import { BotonEnlace, EncabezadoPagina, Insignia, Paginacion, Tarjeta, Vacio, claseBoton } from "@/components/ui";
import { permisosTabla } from "../permisos";

export const metadata: Metadata = { title: "Explorador de datos" };

const POR_PAGINA = 25;

export default async function TablaExplorador({
  params,
  searchParams,
}: {
  params: Promise<{ tabla: string }>;
  searchParams: Promise<{ pagina?: string; col?: string; valor?: string; orden?: string; desc?: string }>;
}) {
  const usuario = await exigirPermiso("modulo.datos");
  const { tabla } = await params;
  const f = await searchParams;
  const meta = await metaTabla(tabla);
  if (!meta) notFound();
  const permisos = permisosTabla(usuario, meta);
  if (!permisos.leer) redirect(`/app/sin-acceso?permiso=${encodeURIComponent(`tabla.${tabla}.leer`)}`);

  const pagina = Math.max(1, Number(f.pagina) || 1);
  const { filas, total } = await leerFilas(meta, {
    pagina,
    porPagina: POR_PAGINA,
    columnaFiltro: f.col,
    valorFiltro: f.valor?.slice(0, 100),
    orden: f.orden,
    descendente: f.desc === "1",
  });

  const enlace = (extra: Record<string, string>) =>
    `/app/datos/${tabla}?${new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v) as [string, string][])}`;
  const editable = permisos.escribir && meta.pk.length > 0;

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/datos", texto: "Explorador de datos" }}
        titulo={<span className="font-mono">{meta.nombre}</span>}
        descripcion={meta.comentario ?? undefined}
        acciones={
          <>
            <Insignia tono={meta.tipo === "VISTA" ? "azul" : "gris"}>{meta.tipo === "VISTA" ? "Vista" : "Tabla"}</Insignia>
            <Insignia tono={permisos.escribir ? "verde" : "gris"}>{permisos.escribir ? "Lectura y escritura" : "Solo lectura"}</Insignia>
            {editable && (
              <BotonEnlace href={`/app/datos/${tabla}/fila`}>
                <Plus className="size-4" /> Nueva fila
              </BotonEnlace>
            )}
          </>
        }
      />

      <Tarjeta className="mb-4 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label className="etiqueta" htmlFor="col">Filtrar columna</label>
            <select id="col" name="col" defaultValue={f.col ?? meta.columnas[0]?.nombre} className="input font-mono">
              {meta.columnas
                .filter((c) => !["binario", "busqueda"].includes(c.categoria))
                .map((c) => (
                  <option key={c.nombre} value={c.nombre}>
                    {c.nombre}
                  </option>
                ))}
            </select>
          </div>
          <div className="min-w-56 flex-1">
            <label className="etiqueta" htmlFor="valor">que contenga</label>
            <input id="valor" name="valor" defaultValue={f.valor} className="input" />
          </div>
          {f.orden && <input type="hidden" name="orden" value={f.orden} />}
          {f.desc && <input type="hidden" name="desc" value={f.desc} />}
          <button type="submit" className={claseBoton("primario")}>
            Filtrar
          </button>
          {f.valor && (
            <Link href={`/app/datos/${tabla}`} className={claseBoton("fantasma")}>
              Limpiar
            </Link>
          )}
        </form>
      </Tarjeta>

      <Tarjeta>
        <div className="border-b border-slate-100 px-5 py-3 text-sm text-slate-500">
          {numero(total)} fila(s) · {meta.columnas.length} columnas
          {meta.pk.length > 0 && ` · clave primaria: ${meta.pk.join(", ")}`}
        </div>
        {filas.length === 0 ? (
          <Vacio titulo="Sin filas" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  {editable && <th className="w-10" />}
                  {meta.columnas.map((c) => {
                    const activa = f.orden === c.nombre;
                    return (
                      <th key={c.nombre} className="whitespace-nowrap" title={`${c.tipo}${c.comentario ? ` · ${c.comentario}` : ""}${c.referencia ? ` → ${c.referencia}` : ""}`}>
                        <Link href={enlace({ orden: c.nombre, desc: activa && f.desc !== "1" ? "1" : "", pagina: "" })} className="inline-flex items-center gap-1 normal-case hover:text-slate-800">
                          {c.esPk && <KeyRound className="size-3 text-amber-500" />}
                          <span className="font-mono">{c.nombre}</span>
                          {activa && (f.desc === "1" ? <ArrowDownWideNarrow className="size-3" /> : <ArrowUpNarrowWide className="size-3" />)}
                        </Link>
                        <span className="block font-mono text-[10px] font-normal tracking-normal text-slate-400 normal-case">{c.tipo}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((fila, i) => {
                  const pk = Object.fromEntries(meta.pk.map((n) => [n, fila[n] ?? ""]));
                  return (
                    <tr key={i}>
                      {editable && (
                        <td>
                          <Link href={`/app/datos/${tabla}/fila?pk=${encodeURIComponent(JSON.stringify(pk))}`} className="text-marca-600 hover:text-marca-800" aria-label="Editar fila">
                            <Pencil className="size-4" />
                          </Link>
                        </td>
                      )}
                      {meta.columnas.map((c) => (
                        <td key={c.nombre} className={cn("max-w-80 truncate font-mono text-xs", fila[c.nombre] === null && "text-slate-300")} title={fila[c.nombre] ?? "NULL"}>
                          {fila[c.nombre] ?? "NULL"}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion pagina={pagina} totalPaginas={Math.ceil(total / POR_PAGINA)} crearHref={(p) => enlace({ pagina: String(p) })} />
      </Tarjeta>
    </>
  );
}
