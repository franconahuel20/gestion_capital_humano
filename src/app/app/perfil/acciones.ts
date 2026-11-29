"use server";

import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { obtenerUsuario } from "@/lib/auth/session";
import { hashContrasena, validarFortaleza, verificarContrasena } from "@/lib/auth/password";
import type { EstadoAccion } from "@/components/formulario";

export async function cambiarContrasena(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const usuario = await obtenerUsuario();
  if (!usuario) return { error: "La sesión expiró." };
  const actual = String(formData.get("actual") ?? "");
  const nueva = String(formData.get("nueva") ?? "");
  const confirmacion = String(formData.get("confirmacion") ?? "");

  const datos = await prisma.usuario.findUnique({ where: { id_usuario: usuario.id } });
  if (!datos || !(await verificarContrasena(actual, datos.hash_contrasena))) return { error: "La contraseña actual no es correcta." };
  if (nueva !== confirmacion) return { error: "La nueva contraseña y su repetición no coinciden." };
  if (nueva === actual) return { error: "La nueva contraseña debe ser distinta de la actual." };
  const debil = validarFortaleza(nueva);
  if (debil) return { error: debil };

  await prisma.$transaction([
    prisma.usuario.update({ where: { id_usuario: usuario.id }, data: { hash_contrasena: await hashContrasena(nueva) } }),
    prisma.sesion_usuario.updateMany({
      where: { id_usuario: usuario.id, revocada: false, NOT: { id_sesion: usuario.sesionId } },
      data: { revocada: true },
    }),
  ]);
  await auditar({ usuarioId: usuario.id, accion: "CAMBIAR_CONTRASENA", entidad: "usuario", idEntidad: usuario.id });
  return { ok: "Contraseña actualizada.", ts: Date.now() };
}
