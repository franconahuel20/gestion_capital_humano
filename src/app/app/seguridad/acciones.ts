"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { hashContrasena, validarFortaleza } from "@/lib/auth/password";
import { verificarPermisoAccion } from "@/lib/auth/session";
import { mensajeErrorBd } from "@/lib/explorador";
import { primerError } from "@/lib/validacion";
import type { EstadoAccion } from "@/components/formulario";

const esquemaUsuario = z.object({
  correo: z.email("Correo inválido.").max(120).transform((v) => v.trim().toLowerCase()),
  nombre: z.string().trim().min(3, "Ingresá el nombre completo.").max(150),
  contrasena: z.string().max(72).optional(),
  idEmpleado: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().int().positive().optional()),
});

export async function guardarUsuario(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("usuarios.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idUsuario")) || null;

  const v = esquemaUsuario.safeParse({
    correo: formData.get("correo"),
    nombre: formData.get("nombre"),
    contrasena: String(formData.get("contrasena") ?? "") || undefined,
    idEmpleado: formData.get("idEmpleado"),
  });
  if (!v.success) return { error: primerError(v.error) };
  const d = v.data;
  const activo = formData.get("activo") === "on";
  const superusuario = formData.get("superusuario") === "on";
  const roles = formData.getAll("rol").map(Number).filter(Boolean);

  if (!id && !d.contrasena) return { error: "Definí una contraseña inicial." };
  if (d.contrasena) {
    const debil = validarFortaleza(d.contrasena);
    if (debil) return { error: debil };
  }

  const previo = id ? await prisma.usuario.findUnique({ where: { id_usuario: id } }) : null;
  if (id && !previo) return { error: "El usuario no existe." };
  // Solo un superusuario puede crear superusuarios o modificar a otro superusuario
  if (!actor.esSuperusuario && (superusuario || previo?.es_superusuario)) {
    return { error: "Solo un superusuario puede otorgar o modificar privilegios de superusuario." };
  }
  if (id === actor.id && (!activo || (previo?.es_superusuario && !superusuario))) {
    return { error: "No podés desactivarte ni quitarte el rol de superusuario a vos mismo." };
  }

  const datos = {
    correo: d.correo,
    nombre_completo: d.nombre,
    id_empleado: d.idEmpleado ?? null,
    activo,
    es_superusuario: actor.esSuperusuario ? superusuario : (previo?.es_superusuario ?? false),
    ...(d.contrasena ? { hash_contrasena: await hashContrasena(d.contrasena), intentos_fallidos: 0, bloqueado_hasta: null } : {}),
  };

  let idUsuario: number;
  try {
    idUsuario = await prisma.$transaction(async (tx) => {
      const usuario = id
        ? await tx.usuario.update({ where: { id_usuario: id }, data: datos })
        : await tx.usuario.create({ data: { ...datos, hash_contrasena: datos.hash_contrasena! } });
      await tx.usuario_rol.deleteMany({ where: { id_usuario: usuario.id_usuario } });
      if (roles.length) await tx.usuario_rol.createMany({ data: roles.map((r) => ({ id_usuario: usuario.id_usuario, id_rol: r })) });
      if (!activo || d.contrasena) {
        await tx.sesion_usuario.updateMany({ where: { id_usuario: usuario.id_usuario, revocada: false, NOT: { id_sesion: actor.sesionId } }, data: { revocada: true } });
      }
      return usuario.id_usuario;
    });
  } catch (error) {
    const mensaje = mensajeErrorBd(error);
    if (mensaje.includes("uq_usuario_correo")) return { error: "Ya existe un usuario con ese correo." };
    if (mensaje.includes("uq_usuario_empleado")) return { error: "Ese empleado ya tiene un usuario asignado." };
    return { error: mensaje };
  }

  await auditar({
    usuarioId: actor.id,
    accion: id ? "EDITAR_USUARIO" : "CREAR_USUARIO",
    entidad: "usuario",
    idEntidad: idUsuario,
    detalle: { correo: d.correo, activo, superusuario: datos.es_superusuario, roles, cambioContrasena: Boolean(d.contrasena) },
  });
  revalidatePath("/app/seguridad");
  if (!id) redirect(`/app/seguridad/usuarios/${idUsuario}?creado=1`);
  return { ok: "Usuario guardado.", ts: Date.now() };
}

/** Excepciones por usuario: cada permiso puede quedar heredado, concedido o denegado. */
export async function guardarPermisosUsuario(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("usuarios.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idUsuario"));
  const usuario = await prisma.usuario.findUnique({ where: { id_usuario: id } });
  if (!usuario) return { error: "El usuario no existe." };
  if (usuario.es_superusuario) return { error: "El superusuario ya tiene todos los permisos." };

  const excepciones: { id_permiso: number; concedido: boolean }[] = [];
  for (const [clave, valor] of formData.entries()) {
    if (!clave.startsWith("p_") || (valor !== "conceder" && valor !== "denegar")) continue;
    excepciones.push({ id_permiso: Number(clave.slice(2)), concedido: valor === "conceder" });
  }
  await prisma.$transaction([
    prisma.usuario_permiso.deleteMany({ where: { id_usuario: id } }),
    prisma.usuario_permiso.createMany({ data: excepciones.map((e) => ({ ...e, id_usuario: id })) }),
  ]);
  await auditar({
    usuarioId: actor.id,
    accion: "CAMBIAR_PERMISOS",
    entidad: "usuario",
    idEntidad: id,
    detalle: { concedidos: excepciones.filter((e) => e.concedido).length, denegados: excepciones.filter((e) => !e.concedido).length },
  });
  revalidatePath(`/app/seguridad/usuarios/${id}`);
  return { ok: `Excepciones guardadas: ${excepciones.length}.`, ts: Date.now() };
}

export async function revocarSesiones(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("usuarios.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idUsuario"));
  const { count } = await prisma.sesion_usuario.updateMany({
    where: { id_usuario: id, revocada: false, NOT: { id_sesion: actor.sesionId } },
    data: { revocada: true },
  });
  await auditar({ usuarioId: actor.id, accion: "REVOCAR_SESIONES", entidad: "usuario", idEntidad: id, detalle: { sesiones: count } });
  revalidatePath(`/app/seguridad/usuarios/${id}`);
  return { ok: `${count} sesión(es) cerradas.`, ts: Date.now() };
}

export async function desbloquearUsuario(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("usuarios.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idUsuario"));
  await prisma.usuario.update({ where: { id_usuario: id }, data: { intentos_fallidos: 0, bloqueado_hasta: null } });
  await auditar({ usuarioId: actor.id, accion: "DESBLOQUEAR_USUARIO", entidad: "usuario", idEntidad: id });
  revalidatePath(`/app/seguridad/usuarios/${id}`);
  return { ok: "Usuario desbloqueado.", ts: Date.now() };
}

export async function guardarRol(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("roles.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idRol")) || null;
  const nombre = String(formData.get("nombre") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  if (nombre.length < 3 || nombre.length > 60) return { error: "El nombre del rol debe tener entre 3 y 60 caracteres." };
  if (descripcion.length > 250) return { error: "La descripción no puede superar los 250 caracteres." };
  const permisos = formData.getAll("permiso").map(Number).filter(Boolean);

  let idRol: number;
  try {
    idRol = await prisma.$transaction(async (tx) => {
      const rol = id
        ? await tx.rol.update({ where: { id_rol: id }, data: { nombre, descripcion: descripcion || null } })
        : await tx.rol.create({ data: { nombre, descripcion: descripcion || null } });
      await tx.rol_permiso.deleteMany({ where: { id_rol: rol.id_rol } });
      if (permisos.length) await tx.rol_permiso.createMany({ data: permisos.map((p) => ({ id_rol: rol.id_rol, id_permiso: p })) });
      return rol.id_rol;
    });
  } catch (error) {
    const mensaje = mensajeErrorBd(error);
    return { error: mensaje.includes("uq_rol_nombre") ? "Ya existe un rol con ese nombre." : mensaje };
  }
  await auditar({ usuarioId: actor.id, accion: id ? "EDITAR_ROL" : "CREAR_ROL", entidad: "rol", idEntidad: idRol, detalle: { nombre, permisos: permisos.length } });
  revalidatePath("/app/seguridad/roles");
  if (!id) redirect(`/app/seguridad/roles/${idRol}?creado=1`);
  return { ok: `Rol guardado con ${permisos.length} permiso(s).`, ts: Date.now() };
}

export async function eliminarRol(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const actor = await verificarPermisoAccion("roles.gestionar");
  if ("error" in actor) return actor;
  const id = Number(formData.get("idRol"));
  const rol = await prisma.rol.findUnique({ where: { id_rol: id }, include: { _count: { select: { usuario_rol: true } } } });
  if (!rol) return { error: "El rol no existe." };
  if (rol.es_sistema) return { error: "Los roles del sistema no se pueden eliminar (podés editar sus permisos)." };
  if (rol._count.usuario_rol > 0) return { error: `El rol está asignado a ${rol._count.usuario_rol} usuario(s). Quitáselo antes de eliminarlo.` };
  await prisma.rol.delete({ where: { id_rol: id } });
  await auditar({ usuarioId: actor.id, accion: "ELIMINAR_ROL", entidad: "rol", idEntidad: id, detalle: { nombre: rol.nombre } });
  revalidatePath("/app/seguridad/roles");
  redirect("/app/seguridad/roles");
}
