import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { BotonEnlace, EncabezadoPagina, Insignia, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Roles" };

export default async function Roles() {
  const usuario = await exigirPermiso("modulo.seguridad");
  const roles = await prisma.rol.findMany({
    orderBy: { nombre: "asc" },
    include: {
      _count: { select: { usuario_rol: true, rol_permiso: true } },
      rol_permiso: { include: { permiso: { select: { tipo: true } } } },
    },
  });

  return (
    <>
      <EncabezadoPagina
        titulo="Roles y permisos"
        descripcion="Un rol agrupa módulos, botones y tablas. Cada usuario recibe la suma de sus roles más sus excepciones individuales."
        acciones={
          puede(usuario, "roles.gestionar") && (
            <BotonEnlace href="/app/seguridad/roles/nuevo">
              <Plus className="size-4" /> Nuevo rol
            </BotonEnlace>
          )
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        {roles.map((r) => {
          const cuenta = (tipo: string) => r.rol_permiso.filter((p) => p.permiso.tipo === tipo).length;
          return (
            <Tarjeta key={r.id_rol} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {puede(usuario, "roles.gestionar") ? (
                    <Link href={`/app/seguridad/roles/${r.id_rol}`} className="text-base font-semibold text-marca-700 hover:underline">
                      {r.nombre}
                    </Link>
                  ) : (
                    <span className="text-base font-semibold">{r.nombre}</span>
                  )}
                  <p className="mt-1 text-sm text-slate-500">{r.descripcion}</p>
                </div>
                {r.es_sistema && <Insignia>del sistema</Insignia>}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Insignia tono="marca">{r._count.usuario_rol} usuario(s)</Insignia>
                <Insignia>{cuenta("MODULO")} módulos</Insignia>
                <Insignia>{cuenta("ACCION")} botones</Insignia>
                <Insignia>{cuenta("TABLA_LECTURA")} lecturas</Insignia>
                <Insignia>{cuenta("TABLA_ESCRITURA")} escrituras</Insignia>
              </div>
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}
