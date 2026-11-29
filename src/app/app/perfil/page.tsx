import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth/session";
import { fechaHora } from "@/lib/formato";
import { FormularioConEstado } from "@/components/formulario";
import { DatoPerfil, EncabezadoPagina, Insignia, Tarjeta, TarjetaTitulo } from "@/components/ui";
import { cambiarContrasena } from "./acciones";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function MiPerfil() {
  const usuario = await exigirUsuario();
  const datos = await prisma.usuario.findUnique({
    where: { id_usuario: usuario.id },
    include: { usuario_rol: { include: { rol: true } }, empleado: true },
  });

  return (
    <>
      <EncabezadoPagina titulo="Mi perfil" descripcion="Tus datos de acceso y permisos." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta>
          <TarjetaTitulo titulo="Cuenta" />
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            <DatoPerfil etiqueta="Nombre">{usuario.nombre}</DatoPerfil>
            <DatoPerfil etiqueta="Correo">{usuario.correo}</DatoPerfil>
            <DatoPerfil etiqueta="Roles">
              {usuario.esSuperusuario ? <Insignia tono="violeta">Superusuario</Insignia> : datos?.usuario_rol.map((r) => r.rol.nombre).join(", ") || "Sin roles"}
            </DatoPerfil>
            <DatoPerfil etiqueta="Empleado">{datos?.empleado ? `${datos.empleado.legajo} · ${datos.empleado.nombres} ${datos.empleado.apellidos}` : "—"}</DatoPerfil>
            <DatoPerfil etiqueta="Último acceso">{fechaHora(datos?.ultimo_acceso)}</DatoPerfil>
            <DatoPerfil etiqueta="Permisos efectivos">{usuario.permisos.length}</DatoPerfil>
          </dl>
          <div className="border-t border-slate-100 px-5 py-4">
            <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Módulos habilitados</p>
            <div className="flex flex-wrap gap-1.5">
              {usuario.modulos.map((m) => (
                <Insignia key={m.codigo} tono="marca">
                  {m.nombre}
                </Insignia>
              ))}
            </div>
          </div>
        </Tarjeta>
        <Tarjeta>
          <TarjetaTitulo titulo="Cambiar contraseña" descripcion="Al cambiarla se cierran tus otras sesiones abiertas." />
          <div className="p-5">
            <FormularioConEstado accion={cambiarContrasena} textoBoton="Actualizar contraseña" textoPendiente="Actualizando…" limpiar>
              <div className="mb-5 space-y-4">
                <div>
                  <label className="etiqueta" htmlFor="actual">Contraseña actual</label>
                  <input id="actual" name="actual" type="password" className="input" required autoComplete="current-password" />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="nueva">Nueva contraseña</label>
                  <input id="nueva" name="nueva" type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="confirmacion">Repetir nueva contraseña</label>
                  <input id="confirmacion" name="confirmacion" type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" />
                </div>
              </div>
            </FormularioConEstado>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
