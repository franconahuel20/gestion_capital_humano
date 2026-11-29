import { SignJWT, jwtVerify } from "jose";

// Este módulo no usa APIs de Node: lo importa también src/proxy.ts.

export const COOKIE_SESION = "gch_session";
export const DURACION_SESION_SEG = 8 * 60 * 60; // 8 horas

export interface PayloadSesion {
  sid: string; // id de la fila en sesion_usuario
  uid: number; // id del usuario
}

function clave(): Uint8Array {
  const secreto = process.env.AUTH_SECRET ?? "";
  if (secreto.length < 32) {
    throw new Error("AUTH_SECRET debe tener al menos 32 caracteres (ver .env.example).");
  }
  return new TextEncoder().encode(secreto);
}

export async function firmarSesion(payload: PayloadSesion): Promise<string> {
  return new SignJWT({ sid: payload.sid, uid: payload.uid })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("gch-talento")
    .setExpirationTime(`${DURACION_SESION_SEG}s`)
    .sign(clave());
}

export async function verificarSesion(token: string | undefined): Promise<PayloadSesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { issuer: "gch-talento", algorithms: ["HS256"] });
    if (typeof payload.sid !== "string" || typeof payload.uid !== "number") return null;
    return { sid: payload.sid, uid: payload.uid };
  } catch {
    return null;
  }
}

export function cookieSegura(): boolean {
  return process.env.COOKIE_SECURE === "true";
}
