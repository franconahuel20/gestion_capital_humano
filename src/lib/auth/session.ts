import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { COOKIE_SESION, verificarSesion } from "@/lib/auth/token";

export interface ModuloMenu {
  codigo: string;
  nombre: string;
  ruta: string;
  icono: string | null;
}

export interface UsuarioSesion {
  id: number;
  sesionId: string;
  nombre: string;
  correo: string;
  esSuperusuario: boolean;
  permisos: string[];
  modulos: ModuloMenu[];
}

/** Usuario de la petición actual (o null). Se resuelve una sola vez por petición. */
export const obtenerUsuario = cache(async (): Promise<UsuarioSesion | null> => {
  const almacen = await cookies();
  const payload = await verificarSesion(almacen.get(COOKIE_SESION)?.value);
  if (!payload) return null;

  const sesion = await prisma.sesion_usuario.findUnique({
    where: { id_sesion: payload.sid },
    include: { usuario: true },
  });
  if (
    !sesion ||
    sesion.revocada ||
    sesion.id_usuario !== payload.uid ||
    sesion.fecha_expiracion.getTime() < Date.now() ||
    !sesion.usuario.activo
  ) {
    return null;
  }

  const filas = await prisma.$queryRaw<{ codigo: string }[]>`
    SELECT codigo FROM vw_permiso_efectivo WHERE id_usuario = ${payload.uid}`;
  const permisos = filas.map((f) => f.codigo);
  const conjunto = new Set(permisos);

  const modulos = await prisma.modulo.findMany({ orderBy: { orden: "asc" } });

  return {
    id: sesion.usuario.id_usuario,
    sesionId: sesion.id_sesion,
    nombre: sesion.usuario.nombre_completo,
    correo: sesion.usuario.correo,
    esSuperusuario: sesion.usuario.es_superusuario,
    permisos,
    modulos: modulos
      .filter((m) => sesion.usuario.es_superusuario || conjunto.has(`modulo.${m.codigo}`))
      .map((m) => ({ codigo: m.codigo, nombre: m.nombre, ruta: m.ruta, icono: m.icono })),
  };
});

export function puede(usuario: Pick<UsuarioSesion, "esSuperusuario" | "permisos">, codigo: string): boolean {
  return usuario.esSuperusuario || usuario.permisos.includes(codigo);
}

/** Exige sesión iniciada; si no, envía al login. */
export async function exigirUsuario(): Promise<UsuarioSesion> {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/login");
  return usuario;
}

/** Exige un permiso; si falta, muestra la pantalla de acceso denegado. */
export async function exigirPermiso(codigo: string): Promise<UsuarioSesion> {
  const usuario = await exigirUsuario();
  if (!puede(usuario, codigo)) redirect(`/app/sin-acceso?permiso=${encodeURIComponent(codigo)}`);
  return usuario;
}

/** Igual que exigirPermiso pero para Server Actions: devuelve un error en lugar de redirigir. */
export async function verificarPermisoAccion(codigo: string): Promise<UsuarioSesion | { error: string }> {
  const usuario = await obtenerUsuario();
  if (!usuario) return { error: "La sesión expiró. Volvé a iniciar sesión." };
  if (!puede(usuario, codigo)) return { error: `No tenés el permiso necesario (${codigo}).` };
  return usuario;
}

export async function datosCliente(): Promise<{ ip: string | null; agente: string | null }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
  return { ip: ip ? ip.slice(0, 45) : null, agente: h.get("user-agent")?.slice(0, 300) ?? null };
}
