import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { etiqueta, fecha } from "@/lib/formato";
import { BarraPuntaje, BotonEnlace, EncabezadoPagina, Insignia, Tarjeta, Vacio, claseBoton, tonoEstadoVacante } from "@/components/ui";

export const metadata: Metadata = { title: "Vacantes" };

const ESTADOS = ["ABIERTA", "EN_SELECCION", "CUBIERTA", "CANCELADA"] as const;

interface FilaVacante {
  id_vacante: number;
  codigo: string;
  puesto: string;
  unidad: string;
  fecha_apertura: Date;
  fecha_cierre: Date | null;
  cantidad: number;
  tipo_reclutamiento: string;
  estado: string;
  postulaciones: number;
  preseleccionados: number;
  seleccionados: number;
  aptos: number;
  puntaje_promedio: number | null;
  puntaje_maximo: number | null;
}

export default async function Vacantes({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const usuario = await exigirPermiso("modulo.vacantes");
  const { estado } = await searchParams;
  const filtro = ESTADOS.find((e) => e === estado);

  const filas = await prisma.$queryRaw<FilaVacante[]>`
    SELECT id_vacante, codigo, puesto, unidad, fecha_apertura, fecha_cierre, cantidad::int, tipo_reclutamiento::text,
           estado::text, postulaciones::int, preseleccionados::int, seleccionados::int, aptos::int,
           puntaje_promedio::float8, puntaje_maximo::float8
    FROM vw_resumen_vacante
    ORDER BY CASE WHEN estado IN ('ABIERTA','EN_SELECCION') THEN 0 ELSE 1 END, fecha_apertura DESC`;
  const visibles = filtro ? filas.filter((f) => f.estado === filtro) : filas;

  return (
    <>
      <EncabezadoPagina
        titulo="Vacantes y ranking ATS"
        descripcion="Cada vacante pondera a sus postulantes contra el perfil del puesto y su cuestionario de filtro."
        acciones={
          puede(usuario, "vacantes.crear") && (
            <BotonEnlace href="/app/vacantes/nueva">
              <Plus className="size-4" /> Nueva vacante
            </BotonEnlace>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/app/vacantes" className={claseBoton(!filtro ? "primario" : "secundario", "sm")}>
          Todas ({filas.length})
        </Link>
        {ESTADOS.map((e) => (
          <Link key={e} href={`/app/vacantes?estado=${e}`} className={claseBoton(filtro === e ? "primario" : "secundario", "sm")}>
            {etiqueta("estadoVacante", e)} ({filas.filter((f) => f.estado === e).length})
          </Link>
        ))}
      </div>

      <Tarjeta>
        {visibles.length === 0 ? (
          <Vacio titulo="No hay vacantes con ese estado" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Vacante</th>
                  <th>Estado</th>
                  <th>Apertura</th>
                  <th className="text-right">Plazas</th>
                  <th className="text-right">Postulantes</th>
                  <th className="text-right">Aptos</th>
                  <th className="text-right">Preselec.</th>
                  <th className="w-44">Puntaje máximo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibles.map((v) => (
                  <tr key={v.id_vacante}>
                    <td>
                      <Link href={`/app/vacantes/${v.id_vacante}`} className="font-medium text-marca-700 hover:underline">
                        {v.puesto}
                      </Link>
                      <p className="text-xs text-slate-500">
                        #{v.id_vacante} · {v.codigo} · {v.unidad}
                      </p>
                    </td>
                    <td>
                      <Insignia tono={tonoEstadoVacante(v.estado)}>{etiqueta("estadoVacante", v.estado)}</Insignia>
                      <p className="mt-1 text-xs text-slate-500">{etiqueta("reclutamiento", v.tipo_reclutamiento)}</p>
                    </td>
                    <td className="whitespace-nowrap">{fecha(v.fecha_apertura)}</td>
                    <td className="text-right tabular-nums">{v.cantidad}</td>
                    <td className="text-right tabular-nums">{v.postulaciones}</td>
                    <td className="text-right tabular-nums">{v.aptos}</td>
                    <td className="text-right tabular-nums">{v.preseleccionados}</td>
                    <td>
                      <BarraPuntaje valor={v.puntaje_maximo} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </>
  );
}
