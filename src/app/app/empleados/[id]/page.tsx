import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirPermiso, puede } from "@/lib/auth/session";
import { fecha, moneda, numero } from "@/lib/formato";
import { DatoPerfil, EncabezadoPagina, Insignia, Tarjeta, TarjetaTitulo } from "@/components/ui";

export const metadata: Metadata = { title: "Empleado" };

export default async function DetalleEmpleado({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirPermiso("modulo.empleados");
  const id = Number((await params).id);
  const e = Number.isInteger(id)
    ? await prisma.empleado.findUnique({
        where: { id_empleado: id },
        include: {
          ocupacion_puesto: { orderBy: { fecha_inicio: "desc" }, include: { puesto: true, evaluacion_desempeno: true } },
          empleado_competencia: { include: { competencia: true }, orderBy: { nivel_actual: "desc" } },
          participacion_capacitacion: { include: { capacitacion: true } },
          candidato: { select: { id_candidato: true } },
        },
      })
    : null;
  if (!e) notFound();

  const brechas = await prisma.$queryRaw<{ puesto: string; competencia: string; nivel_requerido: number; nivel_actual: number; brecha: number }[]>`
    SELECT puesto, competencia, nivel_requerido::int, nivel_actual::int, brecha::int
    FROM vw_brecha_competencias WHERE legajo = ${e.legajo} ORDER BY brecha DESC, competencia`;

  return (
    <>
      <EncabezadoPagina
        volver={{ href: "/app/empleados", texto: "Empleados" }}
        titulo={`${e.nombres} ${e.apellidos}`}
        descripcion={`Legajo ${e.legajo} · ${e.correo ?? "sin correo"}`}
        acciones={
          e.candidato.length > 0 &&
          puede(usuario, "modulo.candidatos") && (
            <Link href={`/app/candidatos/${e.candidato[0].id_candidato}`} className="text-sm font-medium text-marca-600 hover:underline">
              También es candidato interno →
            </Link>
          )
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Tarjeta>
            <TarjetaTitulo titulo="Datos" />
            <dl className="grid gap-4 p-5 sm:grid-cols-4">
              <DatoPerfil etiqueta="Documento">{e.documento_identidad}</DatoPerfil>
              <DatoPerfil etiqueta="Teléfono">{e.telefono ?? "—"}</DatoPerfil>
              <DatoPerfil etiqueta="Ingreso">{fecha(e.fecha_ingreso)}</DatoPerfil>
              <DatoPerfil etiqueta="Estado">{e.estado.toLowerCase()}</DatoPerfil>
            </dl>
          </Tarjeta>
          <Tarjeta>
            <TarjetaTitulo titulo="Historial de puestos y evaluaciones" />
            <ul className="divide-y divide-slate-100">
              {e.ocupacion_puesto.map((o) => (
                <li key={o.id_ocupacion} className="px-5 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{o.puesto.denominacion}</span>
                    <span className="text-xs text-slate-500">
                      {fecha(o.fecha_inicio)} – {o.fecha_fin ? fecha(o.fecha_fin) : "actualidad"} · {o.motivo_movimiento.toLowerCase()} · {moneda(o.salario_asignado)}
                    </span>
                  </div>
                  {o.evaluacion_desempeno.map((ev) => (
                    <p key={ev.id_evaluacion} className="mt-1 text-xs text-slate-600">
                      Evaluación {ev.periodo} ({ev.tipo_revision.replace("_", " ").toLowerCase()}): {numero(ev.calificacion_global, 1)} puntos
                    </p>
                  ))}
                </li>
              ))}
              {e.ocupacion_puesto.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">No ocupa puestos del manual.</li>}
            </ul>
          </Tarjeta>
          <Tarjeta>
            <TarjetaTitulo titulo="Brechas de competencias" descripcion="Competencias que su puesto pide con un nivel mayor al que tiene evaluado (Política 1: Plan de Nivelación)." />
            <table className="tabla">
              <thead>
                <tr>
                  <th>Competencia</th>
                  <th className="text-right">Requerido</th>
                  <th className="text-right">Actual</th>
                  <th className="text-right">Brecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {brechas.map((b) => (
                  <tr key={`${b.puesto}-${b.competencia}`}>
                    <td>{b.competencia}</td>
                    <td className="text-right">{b.nivel_requerido}</td>
                    <td className="text-right">{b.nivel_actual}</td>
                    <td className="text-right">
                      <Insignia tono={b.brecha >= 3 ? "rojo" : "ambar"}>{b.brecha}</Insignia>
                    </td>
                  </tr>
                ))}
                {brechas.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-slate-500">
                      Sin brechas registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Tarjeta>
        </div>
        <div className="space-y-6">
          <Tarjeta>
            <TarjetaTitulo titulo="Competencias evaluadas" />
            <ul className="divide-y divide-slate-100">
              {e.empleado_competencia.map((c) => (
                <li key={c.id_competencia} className="flex justify-between px-5 py-2.5 text-sm">
                  <span>{c.competencia.nombre}</span>
                  <Insignia tono="marca">Nivel {c.nivel_actual}</Insignia>
                </li>
              ))}
              {e.empleado_competencia.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">Sin evaluaciones.</li>}
            </ul>
          </Tarjeta>
          <Tarjeta>
            <TarjetaTitulo titulo="Capacitaciones" />
            <ul className="divide-y divide-slate-100">
              {e.participacion_capacitacion.map((p) => (
                <li key={p.id_capacitacion} className="px-5 py-2.5 text-sm">
                  <p className="font-medium">{p.capacitacion.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {p.capacitacion.horas} h · asistencia {p.asistencia_pct ?? "—"}% · nota {numero(p.calificacion, 2)} · {p.aprobado ? "aprobada" : "no aprobada"}
                  </p>
                </li>
              ))}
              {e.participacion_capacitacion.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">Sin capacitaciones.</li>}
            </ul>
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
