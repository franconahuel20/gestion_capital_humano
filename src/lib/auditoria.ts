import { prisma } from "@/lib/db";
import { datosCliente } from "@/lib/auth/session";
import type { Prisma } from "@/generated/prisma/client";

interface EntradaAuditoria {
  usuarioId: number | null;
  accion: string;
  entidad?: string;
  idEntidad?: string | number;
  detalle?: Prisma.InputJsonValue;
}

/** Registra una acción en la tabla auditoria. Nunca interrumpe la operación principal. */
export async function auditar(entrada: EntradaAuditoria): Promise<void> {
  try {
    const { ip } = await datosCliente();
    await prisma.auditoria.create({
      data: {
        id_usuario: entrada.usuarioId,
        accion: entrada.accion,
        entidad: entrada.entidad ?? null,
        id_entidad: entrada.idEntidad !== undefined ? String(entrada.idEntidad) : null,
        detalle: entrada.detalle,
        direccion_ip: ip,
      },
    });
  } catch (error) {
    console.error("No se pudo registrar la auditoría", error);
  }
}
