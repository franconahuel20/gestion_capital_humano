import type { ReactNode } from "react";
import { Insignia } from "@/components/ui";

export interface PermisoCatalogo {
  id_permiso: number;
  codigo: string;
  tipo: "MODULO" | "ACCION" | "TABLA_LECTURA" | "TABLA_ESCRITURA";
  nombre: string;
  nombre_tabla: string | null;
  modulo: { codigo: string; nombre: string; orden: number } | null;
}

type Modo =
  | { tipo: "rol"; marcados: Set<number> }
  | { tipo: "usuario"; porRol: Set<number>; excepciones: Map<number, boolean>; efectivos: Set<number> };

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{titulo}</h3>
        <p className="text-xs text-slate-500">{descripcion}</p>
      </div>
      {children}
    </section>
  );
}

/** Control de un permiso: casilla (roles) o selector heredado/conceder/denegar (usuarios). */
function Control({ p, modo, etiqueta }: { p: PermisoCatalogo; modo: Modo; etiqueta?: string }) {
  if (modo.tipo === "rol") {
    return (
      <label className="inline-flex items-center gap-2 text-sm text-slate-700" title={p.codigo}>
        <input type="checkbox" name="permiso" value={p.id_permiso} defaultChecked={modo.marcados.has(p.id_permiso)} />
        {etiqueta ?? p.nombre}
      </label>
    );
  }
  const excepcion = modo.excepciones.get(p.id_permiso);
  const valor = excepcion === undefined ? "" : excepcion ? "conceder" : "denegar";
  return (
    <div className="flex items-center justify-between gap-2 text-sm" title={p.codigo}>
      <span className="min-w-0 truncate text-slate-700">
        {etiqueta ?? p.nombre}
        {modo.efectivos.has(p.id_permiso) ? <span className="ml-1 text-emerald-600">●</span> : <span className="ml-1 text-slate-300">●</span>}
      </span>
      <select name={`p_${p.id_permiso}`} defaultValue={valor} className="input w-36 py-1 text-xs" aria-label={`Permiso ${p.codigo}`}>
        <option value="">{modo.porRol.has(p.id_permiso) ? "Heredado: sí" : "Heredado: no"}</option>
        <option value="conceder">Conceder</option>
        <option value="denegar">Denegar</option>
      </select>
    </div>
  );
}

export function MatrizPermisos({ catalogo, modo }: { catalogo: PermisoCatalogo[]; modo: Modo }) {
  const modulos = catalogo.filter((p) => p.tipo === "MODULO").sort((a, b) => (a.modulo?.orden ?? 0) - (b.modulo?.orden ?? 0));
  const acciones = catalogo.filter((p) => p.tipo === "ACCION");
  const grupos = new Map<string, PermisoCatalogo[]>();
  for (const a of acciones) {
    const clave = a.modulo?.nombre ?? "Otros";
    grupos.set(clave, [...(grupos.get(clave) ?? []), a]);
  }
  const tablas = new Map<string, { leer?: PermisoCatalogo; escribir?: PermisoCatalogo }>();
  for (const p of catalogo.filter((x) => x.nombre_tabla)) {
    const fila = tablas.get(p.nombre_tabla!) ?? {};
    if (p.tipo === "TABLA_LECTURA") fila.leer = p;
    else fila.escribir = p;
    tablas.set(p.nombre_tabla!, fila);
  }

  return (
    <div className="space-y-8">
      {modo.tipo === "usuario" && (
        <p className="text-xs text-slate-500">
          <span className="text-emerald-600">●</span> permiso efectivo hoy · “Heredado” respeta lo que dan sus roles; “Conceder” y “Denegar” lo fuerzan para este usuario.
        </p>
      )}
      <Seccion titulo="Módulos" descripcion="Qué secciones del menú puede ver.">
        <div className={modo.tipo === "rol" ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-x-6 gap-y-2 lg:grid-cols-2"}>
          {modulos.map((p) => (
            <Control key={p.id_permiso} p={p} modo={modo} etiqueta={p.modulo?.nombre} />
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Botones y acciones" descripcion="Qué botones puede ver y usar dentro de cada módulo.">
        <div className="grid gap-4 lg:grid-cols-2">
          {[...grupos.entries()].map(([grupo, lista]) => (
            <div key={grupo} className="rounded-lg border border-slate-200 p-3">
              <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{grupo}</p>
              <div className="space-y-2">
                {lista.map((p) => (
                  <Control key={p.id_permiso} p={p} modo={modo} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Tablas y vistas" descripcion="Lectura y escritura en el Explorador de datos. Las tablas de seguridad solo admiten lectura.">
        <div className="max-h-[28rem] overflow-y-auto rounded-lg border border-slate-200">
          <table className="tabla">
            <thead className="sticky top-0">
              <tr>
                <th>Tabla / vista</th>
                <th className="w-48">Leer</th>
                <th className="w-48">Escribir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...tablas.entries()].map(([nombre, fila]) => (
                <tr key={nombre}>
                  <td className="font-mono text-xs">
                    {nombre} {nombre.startsWith("vw_") && <Insignia tono="azul">vista</Insignia>}
                  </td>
                  <td>{fila.leer && <Control p={fila.leer} modo={modo} etiqueta="Leer" />}</td>
                  <td>{fila.escribir ? <Control p={fila.escribir} modo={modo} etiqueta="Escribir" /> : <span className="text-xs text-slate-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>
    </div>
  );
}

export async function cargarCatalogo(prisma: typeof import("@/lib/db").prisma): Promise<PermisoCatalogo[]> {
  const permisos = await prisma.permiso.findMany({
    orderBy: [{ tipo: "asc" }, { codigo: "asc" }],
    include: { modulo: { select: { codigo: true, nombre: true, orden: true } } },
  });
  return permisos.map((p) => ({
    id_permiso: p.id_permiso,
    codigo: p.codigo,
    tipo: p.tipo,
    nombre: p.nombre,
    nombre_tabla: p.nombre_tabla,
    modulo: p.modulo,
  }));
}
