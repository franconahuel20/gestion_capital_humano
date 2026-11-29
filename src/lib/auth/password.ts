import bcrypt from "bcryptjs";

const COSTO = 12;

export async function hashContrasena(contrasena: string): Promise<string> {
  return bcrypt.hash(contrasena, COSTO);
}

export async function verificarContrasena(contrasena: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(contrasena, hash);
  } catch {
    return false;
  }
}

/** Reglas mínimas: 8 caracteres, una letra y un número o símbolo. */
export function validarFortaleza(contrasena: string): string | null {
  if (contrasena.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (contrasena.length > 72) return "La contraseña no puede superar los 72 caracteres.";
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(contrasena)) return "La contraseña debe incluir al menos una letra.";
  if (!/[0-9\W_]/.test(contrasena)) return "La contraseña debe incluir al menos un número o un símbolo.";
  return null;
}
