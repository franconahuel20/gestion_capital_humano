import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, FileText, Target, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigirUsuario, puede } from "@/lib/auth/session";
import { etiqueta, fechaHora, numero } from "@/lib/formato";
import { BarraPuntaje, EncabezadoPagina, Indicador, Insignia, Tarjeta, TarjetaTitulo, tonoEstadoVacante, tonoResultado } from "@/components/ui";

export const metadata: Metadata = { title: "Tablero" };

interface Indicadores {
  empleados: number;
  puestos: number;
  plazas: number;
  ocupadas: number;
  vacantes_abiertas: number;
  candidatos: number;
  postulaciones: number;
  aptas: number;
  promedio: number;
  documentos: number;
  brechas: number;
}

export default async function Tablero() {
  const usuario = await exigirUsuario();
  if (!puede(usuario, "modulo.tablero")) redirect(usuario.modulos[0]?.ruta ?? "/app/perfil");

  const [[ind], vacantes, distribucion, embudo, origenes, lideres, actividad] = await Promise.all([
    prisma.$queryRaw<Indicadores[]>`
      SELECT (SELECT count(*)::int FROM empleado WHERE estado = 'ACTIVO') AS empleados,
             (SELECT count(*)::int FROM puesto) AS puestos,
             (SELECT COALESCE(sum(plazas_autorizadas), 0)::int FROM puesto) AS plazas,
             (SELECT count(*)::int FROM ocupacion_puesto WHERE fecha_fin IS NULL) AS ocupadas,
             (SELECT count(*)::int FROM vacante WHERE estado IN ('ABIERTA','EN_SELECCION')) AS vacantes_abiertas,
             (SELECT count(*)::int FROM candidato) AS candidatos,
             (SELECT count(*)::int FROM postulacion) AS postulaciones,
             (SELECT count(*)::int FROM ponderacion_postulacion WHERE cumple_excluyentes) AS aptas,
             (SELECT COALESCE(avg(puntaje_total), 0)::float8 FROM ponderacion_postulacion) AS promedio,
             (SELECT count(*)::int FROM documento_candidato) AS documentos,
             (SELECT count(*)::int FROM vw_brecha_competencias) AS brechas`,
    prisma.$queryRaw<
      { id_vacante: number; puesto: string; unidad: string; estado: string; postulaciones: number; aptos: number; puntaje_maximo: number | null }[]
    >`
      SELECT id_vacante, puesto, unidad, estado::text AS estado, postulaciones::int, aptos::int, puntaje_maximo::float8
      FROM vw_resumen_vacante WHERE estado IN ('ABIERTA','EN_SELECCION') ORDER BY fecha_apertura DESC`,
    prisma.$queryRaw<{ rango: number; cantidad: number }[]>`
      SELECT LEAST(width_bucket(puntaje_total, 0, 100.0001, 5), 5)::int AS rango, count(*)::int AS cantidad
      FROM ponderacion_postulacion GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<{ resultado: string; cantidad: number }[]>`
      SELECT resultado::text, count(*)::int AS cantidad FROM postulacion GROUP BY 1`,
    prisma.$queryRaw<{ origen: string; cantidad: number }[]>`
      SELECT origen::text, count(*)::int AS cantidad FROM candidato GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<{ id_vacante: number; id_candidato: number; candidato: string; puesto: string; puntaje_total: number }[]>`
      SELECT r.id_vacante, r.id_candidato, c.nombres || ' ' || c.apellidos AS candidato, p.denominacion AS puesto,
             r.puntaje_total::float8
      FROM vw_ranking_postulacion r
      JOIN vacante v ON v.id_vacante = r.id_vacante
      JOIN candidato c ON c.id_candidato = r.id_candidato
      JOIN puesto p ON p.id_puesto = r.id_puesto
      WHERE r.posicion = 1 AND v.estado IN ('ABIERTA','EN_SELECCION')
      ORDER BY r.puntaje_total DESC LIMIT 6`,
    prisma.historial_postulacion.findMany({
      take: 8,
      orderBy: { id_historial: "desc" },
      include: {
        usuario: { select: { nombre_completo: true } },
        postulacion: { include: { candidato: { select: { nombres: true, apellidos: true } }, vacante: { include: { puesto: { select: { denominacion: true } } } } } },
      },
    }),
  ]);

  const maxDistribucion = Math.max(1, ...distribucion.map((d) => d.cantidad));
  const etiquetasRango = ["0–20", "20–40", "40–60", "60–80", "80–100"];
  const totalEmbudo = Math.max(1, embudo.reduce((s, e) => s + e.cantidad, 0));
  const ordenEmbudo = ["EN_PROCESO", "PRESELECCIONADO", "SELECCIONADO", "RECHAZADO"];

  return (
    <>
      <EncabezadoPagina
        titulo={`Hola, ${usuario.nombre.split(" ")[0]}`}
        descripcion="Resumen del capital humano de la Dirección de Informática y del proceso de selección en curso."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador titulo="Empleados activos" valor={numero(ind.empleados)} detalle={`${ind.ocupadas} de ${ind.plazas} plazas ocupadas`} icono={<Users className="size-5" />} />
        <Indicador titulo="Vacantes abiertas" valor={numero(ind.vacantes_abiertas)} detalle={`${ind.puestos} puestos en el manual`} icono={<Briefcase className="size-5" />} />
        <Indicador
          titulo="Postulaciones"
          valor={numero(ind.postulaciones)}
          detalle={`${ind.aptas} cumplen los requisitos excluyentes · ${ind.candidatos} candidatos`}
          icono={<Target className="size-5" />}
        />
        <Indicador titulo="Puntaje ATS promedio" valor={numero(ind.promedio, 1)} detalle={`${ind.documentos} CV en el repositorio · ${ind.brechas} brechas de competencias`} icono={<FileText className="size-5" />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Tarjeta className="xl:col-span-2">
          <TarjetaTitulo titulo="Vacantes en curso" descripcion="Postulaciones recibidas, candidatos aptos y mejor puntaje de cada vacante." />
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Vacante</th>
                  <th>Estado</th>
                  <th className="text-right">Postulaciones</th>
                  <th className="text-right">Aptos</th>
                  <th className="w-48">Mejor puntaje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vacantes.map((v) => (
                  <tr key={v.id_vacante}>
                    <td>
                      {puede(usuario, "modulo.vacantes") ? (
                        <Link href={`/app/vacantes/${v.id_vacante}`} className="font-medium text-marca-700 hover:underline">
                          {v.puesto}
                        </Link>
                      ) : (
                        <span className="font-medium">{v.puesto}</span>
                      )}
                      <p className="text-xs text-slate-500">{v.unidad}</p>
                    </td>
                    <td>
                      <Insignia tono={tonoEstadoVacante(v.estado)}>{etiqueta("estadoVacante", v.estado)}</Insignia>
                    </td>
                    <td className="text-right tabular-nums">{v.postulaciones}</td>
                    <td className="text-right tabular-nums">{v.aptos}</td>
                    <td>
                      <BarraPuntaje valor={v.puntaje_maximo} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>

        <Tarjeta>
          <TarjetaTitulo titulo="Embudo de selección" descripcion="Estado de todas las postulaciones." />
          <div className="space-y-3 p-5">
            {ordenEmbudo.map((r) => {
              const cantidad = embudo.find((e) => e.resultado === r)?.cantidad ?? 0;
              return (
                <div key={r}>
                  <div className="mb-1 flex justify-between text-sm">
                    <Insignia tono={tonoResultado(r)}>{etiqueta("resultado", r)}</Insignia>
                    <span className="font-medium tabular-nums">{cantidad}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-marca-500" style={{ width: `${(cantidad / totalEmbudo) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Tarjeta>

        <Tarjeta>
          <TarjetaTitulo titulo="Distribución de puntajes" descripcion="Cantidad de postulaciones por rango del puntaje ATS." />
          <div className="flex h-48 items-end gap-3 px-5 pt-4 pb-2">
            {etiquetasRango.map((et, i) => {
              const cantidad = distribucion.find((d) => d.rango === i + 1)?.cantidad ?? 0;
              return (
                <div key={et} className="flex flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-xs font-medium tabular-nums text-slate-600">{cantidad}</span>
                  <div className="w-full rounded-t-md bg-gradient-to-t from-marca-600 to-marca-500" style={{ height: `${(cantidad / maxDistribucion) * 120 + 4}px` }} />
                  <span className="text-[11px] text-slate-500">{et}</span>
                </div>
              );
            })}
          </div>
        </Tarjeta>

        <Tarjeta>
          <TarjetaTitulo titulo="Primer lugar de cada vacante" descripcion="Candidato mejor ponderado por el ATS." />
          <ul className="divide-y divide-slate-100">
            {lideres.map((l) => (
              <li key={l.id_vacante} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{l.candidato}</p>
                    <p className="truncate text-xs text-slate-500">{l.puesto}</p>
                  </div>
                  <Insignia tono="verde">{numero(l.puntaje_total, 1)}</Insignia>
                </div>
              </li>
            ))}
          </ul>
        </Tarjeta>

        <Tarjeta>
          <TarjetaTitulo titulo="Origen de los candidatos" />
          <ul className="space-y-3 p-5">
            {origenes.map((o) => (
              <li key={o.origen} className="flex items-center justify-between text-sm">
                <span>{etiqueta("origen", o.origen)}</span>
                <span className="font-semibold tabular-nums">{o.cantidad}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>

        <Tarjeta className="xl:col-span-3">
          <TarjetaTitulo titulo="Actividad reciente del proceso de selección" />
          <ul className="divide-y divide-slate-100">
            {actividad.map((a) => (
              <li key={a.id_historial} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-slate-800">
                    {a.postulacion.candidato.nombres} {a.postulacion.candidato.apellidos}
                  </span>
                  <span className="text-slate-500"> · {a.postulacion.vacante.puesto.denominacion}</span>
                  {a.comentario && <p className="text-xs text-slate-500">{a.comentario}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {a.resultado_anterior && <Insignia tono={tonoResultado(a.resultado_anterior)}>{etiqueta("resultado", a.resultado_anterior)}</Insignia>}
                  {a.resultado_anterior && <span className="text-slate-400">→</span>}
                  <Insignia tono={tonoResultado(a.resultado_nuevo)}>{etiqueta("resultado", a.resultado_nuevo)}</Insignia>
                  <span className="text-xs text-slate-500">
                    {fechaHora(a.fecha)} · {a.usuario?.nombre_completo ?? "Portal / sistema"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </>
  );
}
