import Link from "next/link";
import { Briefcase, CalendarDays, MapPin, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { etiqueta, fecha, numero } from "@/lib/formato";
import { LayoutPortal } from "@/components/portal";
import { Insignia, Tarjeta, Vacio, claseBoton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalEmpleo() {
  const vacantes = await prisma.vacante.findMany({
    where: { estado: { in: ["ABIERTA", "EN_SELECCION"] } },
    orderBy: { fecha_apertura: "desc" },
    include: {
      puesto: { include: { unidad_organizativa: true, rango_salarial: true, tipo_contrato: true } },
    },
  });

  return (
    <LayoutPortal>
      <section className="rounded-2xl bg-gradient-to-br from-marca-900 via-marca-700 to-marca-600 px-6 py-10 text-white sm:px-10">
        <h1 className="max-w-2xl text-3xl font-semibold sm:text-4xl">Sumate a la Dirección de Informática</h1>
        <p className="mt-3 max-w-2xl text-marca-100">
          Postulate completando el formulario o subiendo tu CV. Evaluamos a cada persona contra el perfil del puesto publicado en
          el Manual de Organización, con criterios objetivos y transparentes.
        </p>
        <div className="mt-6 flex flex-wrap gap-6 text-sm text-marca-100">
          <span className="inline-flex items-center gap-2">
            <Briefcase className="size-4" /> {vacantes.length} vacantes publicadas
          </span>
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" /> {vacantes.reduce((s, v) => s + v.cantidad, 0)} plazas disponibles
          </span>
        </div>
      </section>

      <h2 className="mt-10 mb-4 text-lg font-semibold text-slate-900">Vacantes abiertas</h2>
      {vacantes.length === 0 ? (
        <Tarjeta>
          <Vacio titulo="No hay vacantes abiertas en este momento" descripcion="Volvé a visitarnos pronto." />
        </Tarjeta>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {vacantes.map((v) => (
            <Tarjeta key={v.id_vacante} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-marca-600">{v.puesto.codigo}</p>
                  <h3 className="text-base font-semibold text-slate-900">{v.puesto.denominacion}</h3>
                </div>
                <Insignia tono={v.estado === "ABIERTA" ? "verde" : "marca"}>{etiqueta("estadoVacante", v.estado)}</Insignia>
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-slate-600">{v.puesto.proposito}</p>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-3.5" /> {v.puesto.unidad_organizativa.nombre}
                </div>
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" /> Publicada el {fecha(v.fecha_apertura)}
                </div>
                <div>
                  {v.cantidad} plaza{v.cantidad === 1 ? "" : "s"} · Reclutamiento {etiqueta("reclutamiento", v.tipo_reclutamiento).toLowerCase()}
                </div>
                {v.puesto.rango_salarial && (
                  <div>
                    US$ {numero(v.puesto.rango_salarial.salario_minimo)} – {numero(v.puesto.rango_salarial.salario_maximo)}
                  </div>
                )}
              </dl>
              <div className="mt-5 flex gap-2 pt-1">
                <Link href={`/empleos/${v.id_vacante}`} className={claseBoton("secundario", "sm")}>
                  Ver detalle
                </Link>
                <Link href={`/empleos/${v.id_vacante}/postular`} className={claseBoton("primario", "sm")}>
                  Postularme
                </Link>
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
    </LayoutPortal>
  );
}
