import type { Metadata } from "next";
import Link from "next/link";
import { Database, Eye, Lock, Pencil } from "lucide-react";
import { exigirPermiso } from "@/lib/auth/session";
import { listarObjetos, type ObjetoEsquema } from "@/lib/explorador";
import { numero } from "@/lib/formato";
import { EncabezadoPagina, Insignia, Tarjeta, TarjetaTitulo, Vacio } from "@/components/ui";
import { permisosTabla } from "./permisos";

export const metadata: Metadata = { title: "Explorador de datos" };

type ObjetoConPermisos = ObjetoEsquema & { permisos: { leer: boolean; escribir: boolean } };

function Lista({ items }: { items: ObjetoConPermisos[] }) {
  return (
    <ul className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((o) => (
        <li key={o.nombre} className="bg-white">
          <Link href={`/app/datos/${o.nombre}`} className="flex h-full flex-col gap-1 px-5 py-3 hover:bg-slate-50">
            <span className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-medium text-marca-700">{o.nombre}</span>
              {o.permisos.escribir ? (
                <Insignia tono="verde">
                  <Pencil className="size-3" /> escritura
                </Insignia>
              ) : (
                <Insignia>
                  {o.tipo === "VISTA" ? <Eye className="size-3" /> : <Lock className="size-3" />} lectura
                </Insignia>
              )}
            </span>
            <span className="line-clamp-2 text-xs text-slate-500">{o.comentario ?? "Sin descripción"}</span>
            {o.tipo === "TABLA" && <span className="text-[11px] text-slate-400">≈ {numero(o.filas)} filas</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Explorador() {
  const usuario = await exigirPermiso("modulo.datos");
  const objetos = (await listarObjetos())
    .map((o) => ({ ...o, permisos: permisosTabla(usuario, o) }))
    .filter((o) => o.permisos.leer);
  const tablas = objetos.filter((o) => o.tipo === "TABLA");
  const vistas = objetos.filter((o) => o.tipo === "VISTA");


  return (
    <>
      <EncabezadoPagina
        titulo="Explorador de datos"
        descripcion="Acceso directo a las tablas y vistas de PostgreSQL. Solo ves las que tu usuario puede leer y solo editás las que puede escribir. Las validaciones (CHECK, claves foráneas y triggers) siguen aplicándose."
      />
      {objetos.length === 0 ? (
        <Tarjeta>
          <Vacio titulo="No tenés permiso de lectura sobre ninguna tabla" descripcion="Pedile al superusuario permisos de tipo TABLA_LECTURA o TABLA_ESCRITURA." />
        </Tarjeta>
      ) : (
        <div className="space-y-6">
          <Tarjeta>
            <TarjetaTitulo titulo={<span className="inline-flex items-center gap-2"><Database className="size-4" /> Tablas ({tablas.length})</span>} />
            <Lista items={tablas} />
          </Tarjeta>
          {vistas.length > 0 && (
            <Tarjeta>
              <TarjetaTitulo titulo={`Vistas (${vistas.length})`} descripcion="Consultas guardadas: siempre de solo lectura." />
              <Lista items={vistas} />
            </Tarjeta>
          )}
        </div>
      )}
    </>
  );
}
