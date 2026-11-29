import { puede, type UsuarioSesion } from "@/lib/auth/session";
import { TABLAS_SOLO_LECTURA, type MetaTabla } from "@/lib/explorador";

/** Lectura: permiso de leer o de escribir. Escritura: solo tablas con PK que no sean de seguridad. */
export function permisosTabla(usuario: UsuarioSesion, meta: Pick<MetaTabla, "nombre" | "tipo"> & { pk?: string[] }) {
  const escribir =
    meta.tipo === "TABLA" &&
    !TABLAS_SOLO_LECTURA.has(meta.nombre) &&
    (meta.pk === undefined || meta.pk.length > 0) &&
    puede(usuario, `tabla.${meta.nombre}.escribir`);
  const leer = escribir || puede(usuario, `tabla.${meta.nombre}.leer`) || puede(usuario, `tabla.${meta.nombre}.escribir`);
  return { leer, escribir };
}
