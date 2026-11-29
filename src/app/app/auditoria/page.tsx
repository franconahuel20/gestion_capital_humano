import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { fechaHora } from "@/lib/formato";
import { EncabezadoPagina, Insignia, Paginacion, Tarjeta, Vacio, claseBoton } from "@/components/ui";

export const metadata: Metadata = { title: "Auditoría" };

const POR_PAGINA = 40;

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ usuario?: string; accion?: string; pagina?: string }> }) {
  await exigirPermiso("modulo.auditoria");
  const f = await searchParams;
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const where = {
    id_usuario: f.usuario ? Number(f.usuario) : undefined,
    accion: f.accion || undefined,
  };

  const [total, registros, usuarios, acciones] = await Promise.all([
    prisma.auditoria.count({ where }),
    prisma.auditoria.findMany({
      where,
      orderBy: { id_auditoria: "desc" },
      take: POR_PAGINA,
      skip: (pagina - 1) * POR_PAGINA,
      include: { usuario: { select: { nombre_completo: true, correo: true } } },
    }),
    prisma.usuario.findMany({ orderBy: { nombre_completo: "asc" }, select: { id_usuario: true, nombre_completo: true } }),
    prisma.auditoria.findMany({ distinct: ["accion"], select: { accion: true }, orderBy: { accion: "asc" } }),
  ]);

  const enlace = (p: number) => `/app/auditoria?${new URLSearchParams(Object.entries({ ...f, pagina: String(p) }).filter(([, v]) => v) as [string, string][])}`;
  const tono = (accion: string) =>
    accion.includes("FALLIDO") || accion.includes("BLOQUEO") || accion.startsWith("ELIMINAR") ? "rojo" : accion.includes("SESION") ? "azul" : accion.includes("PERMISO") || accion.includes("ROL") || accion.includes("USUARIO") ? "violeta" : "gris";

  return (
    <>
      <EncabezadoPagina titulo="Auditoría" descripcion="Registro inalterable desde la aplicación de ingresos, cambios de permisos, descargas, exportaciones y modificaciones de datos." />
      <Tarjeta className="mb-4 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label className="etiqueta" htmlFor="usuario">Usuario</label>
            <select id="usuario" name="usuario" defaultValue={f.usuario ?? ""} className="input">
              <option value="">Todos</option>
              {usuarios.map((u) => (
                <option key={u.id_usuario} value={u.id_usuario}>
                  {u.nombre_completo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="accion">Acción</label>
            <select id="accion" name="accion" defaultValue={f.accion ?? ""} className="input">
              <option value="">Todas</option>
              {acciones.map((a) => (
                <option key={a.accion} value={a.accion}>
                  {a.accion}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={claseBoton("primario")}>
            Filtrar
          </button>
          {(f.usuario || f.accion) && (
            <Link href="/app/auditoria" className={claseBoton("fantasma")}>
              Limpiar
            </Link>
          )}
        </form>
      </Tarjeta>
      <Tarjeta>
        {registros.length === 0 ? (
          <Vacio titulo="Sin registros" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Detalle</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registros.map((r) => (
                  <tr key={r.id_auditoria.toString()}>
                    <td className="text-xs whitespace-nowrap">{fechaHora(r.fecha)}</td>
                    <td className="text-sm">{r.usuario?.nombre_completo ?? <span className="text-slate-400">Sistema</span>}</td>
                    <td>
                      <Insignia tono={tono(r.accion)}>{r.accion}</Insignia>
                    </td>
                    <td className="font-mono text-xs">
                      {r.entidad ?? "—"}
                      {r.id_entidad ? ` #${r.id_entidad}` : ""}
                    </td>
                    <td className="max-w-md truncate font-mono text-[11px] text-slate-500" title={r.detalle ? JSON.stringify(r.detalle) : undefined}>
                      {r.detalle ? JSON.stringify(r.detalle) : "—"}
                    </td>
                    <td className="text-xs">{r.direccion_ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion pagina={pagina} totalPaginas={Math.ceil(total / POR_PAGINA)} crearHref={enlace} />
      </Tarjeta>
    </>
  );
}
