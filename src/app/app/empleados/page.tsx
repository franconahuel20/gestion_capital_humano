import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { fecha } from "@/lib/formato";
import { EncabezadoPagina, EnlaceDescarga, Insignia, Tarjeta, claseBoton } from "@/components/ui";

export const metadata: Metadata = { title: "Empleados" };

export default async function Empleados({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const usuario = await exigirPermiso("modulo.empleados");
  const { q } = await searchParams;
  const texto = q?.trim();

  const empleados = await prisma.empleado.findMany({
    where: texto
      ? {
          OR: [
            { nombres: { contains: texto, mode: "insensitive" } },
            { apellidos: { contains: texto, mode: "insensitive" } },
            { legajo: { contains: texto, mode: "insensitive" } },
            { correo: { contains: texto, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { legajo: "asc" },
    include: {
      ocupacion_puesto: { where: { fecha_fin: null }, include: { puesto: { include: { unidad_organizativa: true } } } },
      usuario: { select: { id_usuario: true } },
      _count: { select: { empleado_competencia: true, participacion_capacitacion: true } },
    },
  });
  const brechas = await prisma.$queryRaw<{ legajo: string; brechas: number }[]>`
    SELECT legajo, count(*)::int AS brechas FROM vw_brecha_competencias GROUP BY legajo`;
  const brechasPorLegajo = new Map(brechas.map((b) => [b.legajo, b.brechas]));

  return (
    <>
      <EncabezadoPagina
        titulo="Empleados"
        descripcion="Personal de la institución, puesto que ocupa y brechas entre sus competencias y las que pide su puesto (base del Plan de Nivelación)."
        acciones={
          puede(usuario, "empleados.exportar") && (
            <EnlaceDescarga href="/api/exportar/empleados">
              <Download className="size-4" /> Exportar CSV
            </EnlaceDescarga>
          )
        }
      />
      <Tarjeta className="mb-4 p-4">
        <form method="get" className="flex gap-2">
          <input name="q" defaultValue={texto} className="input max-w-md" placeholder="Buscar por nombre, legajo o correo" aria-label="Buscar empleados" />
          <button type="submit" className={claseBoton("primario")}>
            Buscar
          </button>
        </form>
      </Tarjeta>
      <Tarjeta>
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Empleado</th>
                <th>Puesto actual</th>
                <th>Ingreso</th>
                <th>Estado</th>
                <th className="text-right">Brechas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {empleados.map((e) => (
                <tr key={e.id_empleado}>
                  <td>
                    <Link href={`/app/empleados/${e.id_empleado}`} className="font-medium text-marca-700 hover:underline">
                      {e.apellidos}, {e.nombres}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {e.legajo} · {e.correo ?? "sin correo"}
                      {e.usuario ? " · usuario del sistema" : ""}
                    </p>
                  </td>
                  <td className="text-sm">
                    {e.ocupacion_puesto.length === 0 ? (
                      <span className="text-slate-400">Sin puesto del manual</span>
                    ) : (
                      e.ocupacion_puesto.map((o) => (
                        <div key={o.id_ocupacion}>
                          {o.puesto.denominacion}
                          <p className="text-xs text-slate-500">{o.puesto.unidad_organizativa.nombre}</p>
                        </div>
                      ))
                    )}
                  </td>
                  <td className="whitespace-nowrap">{fecha(e.fecha_ingreso)}</td>
                  <td>
                    <Insignia tono={e.estado === "ACTIVO" ? "verde" : "ambar"}>{e.estado.toLowerCase()}</Insignia>
                  </td>
                  <td className="text-right">
                    {brechasPorLegajo.get(e.legajo) ? <Insignia tono="ambar">{brechasPorLegajo.get(e.legajo)}</Insignia> : <span className="text-slate-400">0</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
