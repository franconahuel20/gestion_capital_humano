import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { fechaHora } from "@/lib/formato";
import { BotonEnlace, EncabezadoPagina, Insignia, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Usuarios" };

export default async function Usuarios() {
  const usuario = await exigirPermiso("modulo.seguridad");
  const usuarios = await prisma.$queryRaw<
    {
      id_usuario: number;
      correo: string;
      nombre_completo: string;
      es_superusuario: boolean;
      activo: boolean;
      ultimo_acceso: Date | null;
      legajo: string | null;
      roles: string;
      permisos_efectivos: number;
    }[]
  >`SELECT id_usuario, correo, nombre_completo, es_superusuario, activo, ultimo_acceso, legajo, roles, permisos_efectivos::int
      FROM vw_usuario_resumen ORDER BY es_superusuario DESC, activo DESC, nombre_completo`;

  return (
    <>
      <EncabezadoPagina
        titulo="Usuarios y permisos"
        descripcion="Quién puede ingresar al sistema y qué puede ver o hacer. Los permisos se asignan por rol y se pueden ajustar por usuario."
        acciones={
          puede(usuario, "usuarios.gestionar") && (
            <BotonEnlace href="/app/seguridad/usuarios/nuevo">
              <UserPlus className="size-4" /> Nuevo usuario
            </BotonEnlace>
          )
        }
      />
      <Tarjeta>
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Roles</th>
                <th>Estado</th>
                <th className="text-right">Permisos efectivos</th>
                <th>Último acceso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuarios.map((u) => (
                <tr key={u.id_usuario}>
                  <td>
                    {puede(usuario, "usuarios.gestionar") ? (
                      <Link href={`/app/seguridad/usuarios/${u.id_usuario}`} className="font-medium text-marca-700 hover:underline">
                        {u.nombre_completo}
                      </Link>
                    ) : (
                      <span className="font-medium">{u.nombre_completo}</span>
                    )}
                    <p className="text-xs text-slate-500">
                      {u.correo}
                      {u.legajo ? ` · legajo ${u.legajo}` : ""}
                    </p>
                  </td>
                  <td className="text-sm">{u.es_superusuario ? <Insignia tono="violeta">Superusuario</Insignia> : u.roles || <span className="text-slate-400">Sin roles</span>}</td>
                  <td>{u.activo ? <Insignia tono="verde">Activo</Insignia> : <Insignia tono="rojo">Inactivo</Insignia>}</td>
                  <td className="text-right tabular-nums">{u.permisos_efectivos}</td>
                  <td className="text-xs whitespace-nowrap">{fechaHora(u.ultimo_acceso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
