"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { auditar } from "@/lib/auditoria";
import { datosCliente, obtenerUsuario } from "@/lib/auth/session";
import { hashContrasena, verificarContrasena } from "@/lib/auth/password";
import { COOKIE_SESION, DURACION_SESION_SEG, cookieSegura, firmarSesion } from "@/lib/auth/token";

export type EstadoLogin = { error?: string } | null;

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;
// Hash de una contraseña cualquiera: iguala el tiempo de respuesta cuando el correo no existe
let hashSenuelo: Promise<string> | null = null;
const obtenerHashSenuelo = () => (hashSenuelo ??= hashContrasena("contrasena-inexistente"));

function destinoSeguro(valor: FormDataEntryValue | null): string {
  const texto = typeof valor === "string" ? valor : "";
  return texto.startsWith("/app") && !texto.startsWith("//") ? texto : "/app";
}

export async function iniciarSesion(_previo: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const correo = String(formData.get("correo") ?? "").trim().toLowerCase();
  const contrasena = String(formData.get("contrasena") ?? "");
  const destino = destinoSeguro(formData.get("siguiente"));
  if (!correo || !contrasena) return { error: "Ingresá tu correo y tu contraseña." };

  const generico = "Correo o contraseña incorrectos.";
  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  if (!usuario) {
    await verificarContrasena(contrasena, await obtenerHashSenuelo());
    return { error: generico };
  }

  const ahora = new Date();
  if (usuario.bloqueado_hasta && usuario.bloqueado_hasta > ahora) {
    const minutos = Math.ceil((usuario.bloqueado_hasta.getTime() - ahora.getTime()) / 60000);
    return { error: `El usuario está bloqueado por intentos fallidos. Probá de nuevo en ${minutos} minuto(s).` };
  }

  if (!(await verificarContrasena(contrasena, usuario.hash_contrasena))) {
    const intentos = usuario.intentos_fallidos + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await prisma.usuario.update({
      where: { id_usuario: usuario.id_usuario },
      data: {
        intentos_fallidos: bloquear ? 0 : intentos,
        bloqueado_hasta: bloquear ? new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60000) : null,
      },
    });
    await auditar({ usuarioId: usuario.id_usuario, accion: bloquear ? "BLOQUEO_USUARIO" : "INICIO_SESION_FALLIDO", entidad: "usuario", idEntidad: usuario.id_usuario });
    return {
      error: bloquear
        ? `Demasiados intentos fallidos: el usuario quedó bloqueado ${MINUTOS_BLOQUEO} minutos.`
        : `${generico} Te quedan ${MAX_INTENTOS - intentos} intento(s).`,
    };
  }

  if (!usuario.activo) {
    return { error: "Tu usuario está desactivado. Pedile al administrador que lo habilite." };
  }

  const { ip, agente } = await datosCliente();
  const sesion = await prisma.sesion_usuario.create({
    data: {
      id_usuario: usuario.id_usuario,
      fecha_inicio: ahora,
      fecha_expiracion: new Date(ahora.getTime() + DURACION_SESION_SEG * 1000),
      direccion_ip: ip,
      agente_usuario: agente,
    },
  });
  await prisma.usuario.update({
    where: { id_usuario: usuario.id_usuario },
    data: { intentos_fallidos: 0, bloqueado_hasta: null, ultimo_acceso: ahora },
  });

  const token = await firmarSesion({ sid: sesion.id_sesion, uid: usuario.id_usuario });
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSegura(),
    path: "/",
    maxAge: DURACION_SESION_SEG,
  });
  await auditar({ usuarioId: usuario.id_usuario, accion: "INICIO_SESION", entidad: "usuario", idEntidad: usuario.id_usuario });
  redirect(destino);
}

export async function cerrarSesion(): Promise<void> {
  const usuario = await obtenerUsuario();
  if (usuario) {
    await prisma.sesion_usuario.update({ where: { id_sesion: usuario.sesionId }, data: { revocada: true } });
    await auditar({ usuarioId: usuario.id, accion: "CIERRE_SESION", entidad: "usuario", idEntidad: usuario.id });
  }
  (await cookies()).delete(COOKIE_SESION);
  redirect("/login");
}
