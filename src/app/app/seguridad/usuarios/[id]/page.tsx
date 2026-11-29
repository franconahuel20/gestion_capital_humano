import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { fechaHora } from "@/lib/formato";
import { FormularioConEstado } from "@/components/formulario";
import { Aviso, EncabezadoPagina, Insignia, Tarjeta, TarjetaTitulo } from "@/components/ui";
import { desbloquearUsuario, guardarPermisosUsuario, guardarUsuario, revocarSesiones } from "../../acciones";
import { CamposUsuario } from "../../campos-usuario";
import { MatrizPermisos, cargarCatalogo } from "../../matriz";

export const metadata: Metadata = { title: "Editar usuario" };

export default async function EditarUsuario({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creado?: string }> }) {
  const actor = await exigirPermiso("usuarios.gestionar");
  const id = Number((await params).id);
  const { creado } = await searchParams;
  const u = Number.isInteger(id)
    ? await prisma.usuario.findUnique({
        where: { id_usuario: id },
        include: {
          usuario_rol: true,
          usuario_permiso: true,
          sesion_usuario: { orderBy: { fecha_inicio: "desc" }, take: 8 },
        },
      })
    : null;
  if (!u) notFound();

  const [roles, empleados, catalogo, porRol, efectivos] = await Promise.all([
    prisma.rol.findMany({ orderBy: { nombre: "asc" } }),
    prisma.empleado.findMany({ where: { OR: [{ usuario: null }, { id_empleado: u.id_empleado ?? -1 }] }, orderBy: { legajo: "asc" } }),
    cargarCatalogo(prisma),
    prisma.rol_permiso.findMany({ where: { id_rol: { in: u.usuario_rol.map((r) => r.id_rol) } }, select: { id_permiso: true } }),
    prisma.$queryRaw<{ id_permiso: number }[]>`SELECT id_permiso FROM vw_permiso_efectivo WHERE id_usuario = ${id}`,
  ]);
  const soloSuper = u.es_superusuario && !actor.esSuperusuario;
  const bloqueado = u.bloqueado_hasta && u.bloqueado_hasta > new Date();

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/seguridad", texto: "Usuarios" }}
        titulo={u.nombre_completo}
        descripcion={`${u.correo} · creado el ${fechaHora(u.fecha_creacion)} · último acceso ${fechaHora(u.ultimo_acceso)}`}
        acciones={
          <>
            {u.es_superusuario && <Insignia tono="violeta">Superusuario</Insignia>}
            {u.activo ? <Insignia tono="verde">Activo</Insignia> : <Insignia tono="rojo">Inactivo</Insignia>}
            {bloqueado && <Insignia tono="ambar">Bloqueado por intentos fallidos</Insignia>}
          </>
        }
      />
      {creado && <Aviso tipo="exito" className="mb-4">Usuario creado. Ya puede iniciar sesión con su correo y la contraseña inicial.</Aviso>}
      {soloSuper && <Aviso tipo="advertencia" className="mb-4">Solo otro superusuario puede modificar a un superusuario.</Aviso>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Tarjeta>
            <TarjetaTitulo titulo="Datos de acceso y roles" />
            <div className="p-5">
              <FormularioConEstado accion={guardarUsuario} textoBoton="Guardar usuario" textoPendiente="Guardando…">
                <CamposUsuario
                  usuario={u}
                  roles={roles}
                  rolesAsignados={new Set(u.usuario_rol.map((r) => r.id_rol))}
                  empleados={empleados.map((e) => ({ id_empleado: e.id_empleado, legajo: e.legajo, nombre: `${e.apellidos}, ${e.nombres}` }))}
                  puedeSuperusuario={actor.esSuperusuario}
                />
              </FormularioConEstado>
            </div>
          </Tarjeta>

          <Tarjeta>
            <TarjetaTitulo titulo="Permisos individuales" descripcion="Excepciones sobre lo que otorgan sus roles: conceder o denegar módulos, botones y tablas a este usuario." />
            <div className="p-5">
              {u.es_superusuario ? (
                <Aviso>El superusuario tiene todos los permisos; no necesita excepciones.</Aviso>
              ) : (
                <FormularioConEstado accion={guardarPermisosUsuario} textoBoton="Guardar permisos individuales" textoPendiente="Guardando…">
                  <input type="hidden" name="idUsuario" value={id} />
                  <div className="mb-5">
                    <MatrizPermisos
                      catalogo={catalogo}
                      modo={{
                        tipo: "usuario",
                        porRol: new Set(porRol.map((p) => p.id_permiso)),
                        excepciones: new Map(u.usuario_permiso.map((p) => [p.id_permiso, p.concedido])),
                        efectivos: new Set(efectivos.map((p) => p.id_permiso)),
                      }}
                    />
                  </div>
                </FormularioConEstado>
              )}
            </div>
          </Tarjeta>
        </div>

        <div className="space-y-6">
          <Tarjeta>
            <TarjetaTitulo titulo="Resumen" />
            <dl className="space-y-2 p-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Permisos efectivos</dt>
                <dd className="font-semibold">{efectivos.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Excepciones</dt>
                <dd className="font-semibold">{u.usuario_permiso.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Intentos fallidos</dt>
                <dd className="font-semibold">{u.intentos_fallidos}</dd>
              </div>
            </dl>
            {bloqueado && (
              <div className="border-t border-slate-100 p-5">
                <FormularioConEstado accion={desbloquearUsuario} textoBoton="Desbloquear" variante="secundario" tamano="sm">
                  <input type="hidden" name="idUsuario" value={id} />
                </FormularioConEstado>
              </div>
            )}
          </Tarjeta>
          <Tarjeta>
            <TarjetaTitulo titulo="Sesiones recientes" />
            <ul className="divide-y divide-slate-100 text-xs">
              {u.sesion_usuario.map((s) => {
                const vigente = !s.revocada && s.fecha_expiracion > new Date();
                return (
                  <li key={s.id_sesion} className="px-5 py-2.5">
                    <div className="flex justify-between gap-2">
                      <span>{fechaHora(s.fecha_inicio)}</span>
                      {vigente ? <Insignia tono="verde">vigente</Insignia> : s.revocada ? <Insignia tono="rojo">cerrada</Insignia> : <Insignia>expirada</Insignia>}
                    </div>
                    <p className="truncate text-slate-500">
                      {s.direccion_ip ?? "IP desconocida"} · {s.agente_usuario ?? "—"}
                    </p>
                  </li>
                );
              })}
              {u.sesion_usuario.length === 0 && <li className="px-5 py-4 text-slate-500">Sin sesiones.</li>}
            </ul>
            <div className="border-t border-slate-100 p-5">
              <FormularioConEstado accion={revocarSesiones} textoBoton="Cerrar todas sus sesiones" variante="secundario" tamano="sm" confirmar="¿Cerrar todas las sesiones abiertas de este usuario?">
                <input type="hidden" name="idUsuario" value={id} />
              </FormularioConEstado>
            </div>
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
