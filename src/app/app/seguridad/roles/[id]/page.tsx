import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { FormularioConEstado } from "@/components/formulario";
import { Aviso, EncabezadoPagina, Tarjeta, TarjetaTitulo } from "@/components/ui";
import { eliminarRol, guardarRol } from "../../acciones";
import { MatrizPermisos, cargarCatalogo } from "../../matriz";

export const metadata: Metadata = { title: "Rol" };

/** Sirve para crear (id = "nuevo") y para editar un rol. */
export default async function EditarRol({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creado?: string }> }) {
  await exigirPermiso("roles.gestionar");
  const { id: idTexto } = await params;
  const { creado } = await searchParams;
  const nuevo = idTexto === "nuevo";
  const id = Number(idTexto);
  const rol = nuevo
    ? null
    : Number.isInteger(id)
      ? await prisma.rol.findUnique({ where: { id_rol: id }, include: { rol_permiso: true, usuario_rol: { include: { usuario: true } } } })
      : null;
  if (!nuevo && !rol) notFound();
  const catalogo = await cargarCatalogo(prisma);

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/seguridad/roles", texto: "Roles" }}
        titulo={rol ? `Rol: ${rol.nombre}` : "Nuevo rol"}
        descripcion={rol ? `Asignado a: ${rol.usuario_rol.map((u) => u.usuario.nombre_completo).join(", ") || "nadie"}` : "Definí el nombre y marcá los permisos que otorga."}
      />
      {creado && <Aviso tipo="exito" className="mb-4">Rol creado.</Aviso>}
      <Tarjeta className="mb-6">
        <TarjetaTitulo titulo="Definición y permisos" />
        <div className="p-5">
          <FormularioConEstado accion={guardarRol} textoBoton={rol ? "Guardar rol" : "Crear rol"} textoPendiente="Guardando…">
            {rol && <input type="hidden" name="idRol" value={rol.id_rol} />}
            <div className="mb-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="etiqueta" htmlFor="nombre">Nombre *</label>
                <input id="nombre" name="nombre" className="input" required maxLength={60} defaultValue={rol?.nombre} />
              </div>
              <div>
                <label className="etiqueta" htmlFor="descripcion">Descripción</label>
                <input id="descripcion" name="descripcion" className="input" maxLength={250} defaultValue={rol?.descripcion ?? ""} />
              </div>
            </div>
            <div className="mb-5">
              <MatrizPermisos catalogo={catalogo} modo={{ tipo: "rol", marcados: new Set(rol?.rol_permiso.map((p) => p.id_permiso) ?? []) }} />
            </div>
          </FormularioConEstado>
        </div>
      </Tarjeta>
      {rol && !rol.es_sistema && (
        <Tarjeta className="border-rose-200 p-5">
          <h2 className="text-sm font-semibold text-rose-700">Eliminar rol</h2>
          <p className="mt-1 mb-3 text-xs text-slate-600">Solo se puede eliminar si no está asignado a ningún usuario.</p>
          <FormularioConEstado accion={eliminarRol} textoBoton="Eliminar rol" variante="peligro" tamano="sm" confirmar={`¿Eliminar el rol ${rol.nombre}?`}>
            <input type="hidden" name="idRol" value={rol.id_rol} />
          </FormularioConEstado>
        </Tarjeta>
      )}
    </>
  );
}
