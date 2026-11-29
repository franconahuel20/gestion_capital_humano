import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { exigirPermiso } from "@/lib/auth/session";
import { columnasEditables, leerFila, metaTabla, type Columna } from "@/lib/explorador";
import { FormularioConEstado } from "@/components/formulario";
import { Aviso, EncabezadoPagina, Tarjeta, TarjetaTitulo } from "@/components/ui";
import { borrarFila, guardarFila } from "../../acciones";
import { permisosTabla } from "../../permisos";

export const metadata: Metadata = { title: "Editar fila" };

function Entrada({ c, valor, nueva }: { c: Columna; valor: string | null; nueva: boolean }) {
  const nombre = `campo__${c.nombre}`;
  const comun = { id: nombre, name: nombre, defaultValue: valor ?? "", className: "input font-mono text-xs" };
  const bloqueada = !nueva && (c.identidad || c.esPk);
  if (bloqueada) return <input {...comun} readOnly disabled />;
  if (c.categoria === "enum") {
    return (
      <select {...comun}>
        {(c.nulo || nueva) && <option value="">{nueva && c.conDefecto ? "(valor por defecto)" : "NULL"}</option>}
        {c.valoresEnum.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    );
  }
  if (c.categoria === "booleano") {
    return (
      <select {...comun}>
        {(c.nulo || nueva) && <option value="">{nueva && c.conDefecto ? "(valor por defecto)" : "NULL"}</option>}
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  }
  if (c.categoria === "fecha") return <input {...comun} type="date" />;
  if (c.categoria === "json" || (c.categoria === "texto" && (c.tipo === "text" || /\((\d{3,})\)/.test(c.tipo)))) {
    return <textarea {...comun} rows={3} />;
  }
  return (
    <input
      {...comun}
      inputMode={c.categoria === "numero" ? "decimal" : undefined}
      placeholder={c.categoria === "fechahora" ? "AAAA-MM-DD HH:MM:SS" : c.identidad && nueva ? "(automático)" : undefined}
    />
  );
}

export default async function FilaExplorador({
  params,
  searchParams,
}: {
  params: Promise<{ tabla: string }>;
  searchParams: Promise<{ pk?: string; creada?: string }>;
}) {
  const usuario = await exigirPermiso("modulo.datos");
  const { tabla } = await params;
  const { pk: pkTexto, creada } = await searchParams;
  const meta = await metaTabla(tabla);
  if (!meta) notFound();
  if (!permisosTabla(usuario, meta).escribir || meta.pk.length === 0) {
    redirect(`/app/sin-acceso?permiso=${encodeURIComponent(`tabla.${tabla}.escribir`)}`);
  }

  let pk: Record<string, string> | null = null;
  if (pkTexto) {
    try {
      pk = JSON.parse(pkTexto);
    } catch {
      notFound();
    }
  }
  const fila = pk ? await leerFila(meta, pk) : null;
  if (pk && !fila) notFound();
  const nueva = !pk;

  return (
    <>
      <EncabezadoPagina
        volver={{ href: `/app/datos/${tabla}`, texto: tabla }}
        titulo={nueva ? `Nueva fila en ${tabla}` : `Editar fila de ${tabla}`}
        descripcion={pk ? `Clave: ${Object.entries(pk).map(([k, v]) => `${k} = ${v}`).join(", ")}` : "Los campos vacíos toman su valor por defecto o NULL."}
      />
      {creada && <Aviso tipo="exito" className="mb-4">Fila creada correctamente.</Aviso>}
      <Tarjeta className="mb-6">
        <TarjetaTitulo titulo="Valores" descripcion="Al guardar se aplican todas las restricciones de la base (tipos, CHECK, UNIQUE, claves foráneas y triggers)." />
        <div className="p-5">
          <FormularioConEstado accion={guardarFila} textoBoton={nueva ? "Insertar fila" : "Guardar cambios"} textoPendiente="Guardando…">
            <input type="hidden" name="__tabla" value={tabla} />
            {pk && <input type="hidden" name="__pk" value={JSON.stringify(pk)} />}
            <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {columnasEditables(meta).map((c) => (
                <div key={c.nombre}>
                  <label className="etiqueta font-mono" htmlFor={`campo__${c.nombre}`}>
                    {c.nombre}
                    {!c.nulo && !c.conDefecto && !c.identidad && <span className="text-rose-600"> *</span>}
                    <span className="ml-1 text-[11px] font-normal text-slate-400">{c.tipo}</span>
                  </label>
                  <Entrada c={c} valor={fila?.[c.nombre] ?? null} nueva={nueva} />
                  {(c.comentario || c.referencia) && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {c.comentario}
                      {c.referencia ? ` → referencia a ${c.referencia}` : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </FormularioConEstado>
        </div>
      </Tarjeta>
      {!nueva && (
        <Tarjeta className="border-rose-200 p-5">
          <h2 className="text-sm font-semibold text-rose-700">Eliminar fila</h2>
          <p className="mt-1 mb-3 text-xs text-slate-600">Las claves foráneas pueden impedirlo o borrar filas relacionadas en cascada.</p>
          <FormularioConEstado accion={borrarFila} textoBoton="Eliminar fila" variante="peligro" tamano="sm" confirmar="¿Eliminar esta fila? No se puede deshacer.">
            <input type="hidden" name="__tabla" value={tabla} />
            <input type="hidden" name="__pk" value={JSON.stringify(pk)} />
          </FormularioConEstado>
        </Tarjeta>
      )}
    </>
  );
}
