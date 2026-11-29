"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auditar } from "@/lib/auditoria";
import { obtenerUsuario } from "@/lib/auth/session";
import { actualizarFila, eliminarFila, insertarFila, mensajeErrorBd, metaTabla } from "@/lib/explorador";
import type { EstadoAccion } from "@/components/formulario";
import { permisosTabla } from "./permisos";

async function contexto(formData: FormData) {
  const usuario = await obtenerUsuario();
  if (!usuario) return { error: "La sesión expiró." } as const;
  const meta = await metaTabla(String(formData.get("__tabla") ?? ""));
  if (!meta) return { error: "La tabla no existe." } as const;
  if (!permisosTabla(usuario, meta).escribir) return { error: `No tenés permiso de escritura sobre ${meta.nombre}.` } as const;
  let pk: Record<string, string> | null = null;
  const pkTexto = formData.get("__pk");
  if (pkTexto) {
    try {
      pk = JSON.parse(String(pkTexto));
    } catch {
      return { error: "Clave primaria inválida." } as const;
    }
  }
  return { usuario, meta, pk } as const;
}

export async function guardarFila(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const ctx = await contexto(formData);
  if ("error" in ctx) return { error: ctx.error };
  const { usuario, meta, pk } = ctx;

  const valores: Record<string, string> = {};
  for (const [clave, valor] of formData.entries()) {
    if (clave.startsWith("campo__")) valores[clave.slice(7)] = String(valor);
  }

  let destino: Record<string, string> | null = pk;
  try {
    if (pk) {
      await actualizarFila(meta, pk, valores);
    } else {
      destino = await insertarFila(meta, valores);
    }
  } catch (error) {
    return { error: mensajeErrorBd(error) };
  }
  await auditar({ usuarioId: usuario.id, accion: pk ? "EXPLORADOR_ACTUALIZAR" : "EXPLORADOR_INSERTAR", entidad: meta.nombre, idEntidad: JSON.stringify(destino), detalle: valores });
  revalidatePath(`/app/datos/${meta.nombre}`);
  if (!pk && destino) redirect(`/app/datos/${meta.nombre}/fila?pk=${encodeURIComponent(JSON.stringify(destino))}&creada=1`);
  return { ok: "Fila guardada.", ts: Date.now() };
}

export async function borrarFila(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const ctx = await contexto(formData);
  if ("error" in ctx) return { error: ctx.error };
  const { usuario, meta, pk } = ctx;
  if (!pk) return { error: "Falta la clave primaria." };
  try {
    const n = await eliminarFila(meta, pk);
    if (n === 0) return { error: "La fila ya no existe." };
  } catch (error) {
    return { error: mensajeErrorBd(error) };
  }
  await auditar({ usuarioId: usuario.id, accion: "EXPLORADOR_ELIMINAR", entidad: meta.nombre, idEntidad: JSON.stringify(pk) });
  revalidatePath(`/app/datos/${meta.nombre}`);
  redirect(`/app/datos/${meta.nombre}`);
}
