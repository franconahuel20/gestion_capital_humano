import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GraduationCap, ListChecks, Timer } from "lucide-react";
import { prisma } from "@/lib/db";
import { etiqueta, fecha, numero } from "@/lib/formato";
import { LayoutPortal } from "@/components/portal";
import { Insignia, Tarjeta, TarjetaTitulo, claseBoton } from "@/components/ui";

async function cargarVacante(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.vacante.findUnique({
    where: { id_vacante: id },
    include: {
      pregunta_vacante: { select: { id_pregunta: true } },
      puesto: {
        include: {
          unidad_organizativa: true,
          rango_salarial: true,
          tipo_contrato: true,
          unidad_competencia: { orderBy: { numeral: "asc" }, include: { elemento_competencia: { orderBy: { orden: "asc" } } } },
          requisito_educacion: { include: { nivel_educativo: true } },
          requisito_experiencia: true,
          puesto_competencia: { include: { competencia: true }, orderBy: { nivel_requerido: "desc" } },
          condicion_trabajo: true,
        },
      },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const vacante = await cargarVacante(Number((await params).id));
  return { title: vacante ? vacante.puesto.denominacion : "Vacante" };
}

export default async function DetalleVacantePublica({ params }: { params: Promise<{ id: string }> }) {
  const vacante = await cargarVacante(Number((await params).id));
  if (!vacante) notFound();
  const abierta = vacante.estado === "ABIERTA" || vacante.estado === "EN_SELECCION";
  const p = vacante.puesto;

  return (
    <LayoutPortal>
      <Link href="/" className="text-sm font-medium text-marca-600 hover:text-marca-700">
        ← Todas las vacantes
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-marca-600">
            {p.codigo} · {p.unidad_organizativa.nombre}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">{p.denominacion}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Insignia tono={abierta ? "verde" : "gris"}>{etiqueta("estadoVacante", vacante.estado)}</Insignia>
            <Insignia>{vacante.cantidad} plaza(s)</Insignia>
            <Insignia>Reclutamiento {etiqueta("reclutamiento", vacante.tipo_reclutamiento).toLowerCase()}</Insignia>
            {p.tipo_contrato && <Insignia>{p.tipo_contrato.nombre}</Insignia>}
            {p.rango_salarial && (
              <Insignia tono="verde">
                US$ {numero(p.rango_salarial.salario_minimo)} – {numero(p.rango_salarial.salario_maximo)}
              </Insignia>
            )}
          </div>
        </div>
        {abierta ? (
          <Link href={`/empleos/${vacante.id_vacante}/postular`} className={claseBoton("primario")}>
            Postularme a esta vacante
          </Link>
        ) : (
          <Insignia tono="rojo">Esta vacante ya no recibe postulaciones</Insignia>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Tarjeta>
            <TarjetaTitulo titulo="Propósito del puesto" />
            <p className="px-5 py-4 text-sm leading-relaxed text-slate-700">{p.proposito}</p>
          </Tarjeta>
          {p.unidad_competencia.length > 0 && (
            <Tarjeta>
              <TarjetaTitulo titulo="Funciones principales" descripcion="Unidades y elementos de competencia del manual." />
              <ul className="space-y-4 px-5 py-4 text-sm text-slate-700">
                {p.unidad_competencia.map((u) => (
                  <li key={u.id_unidad_competencia}>
                    <p className="font-medium text-slate-900">
                      {u.numeral} {u.descripcion}
                    </p>
                    {u.elemento_competencia.length > 0 && (
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
                        {u.elemento_competencia.map((e) => (
                          <li key={e.id_elemento}>{e.descripcion}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
          {p.puesto_competencia.length > 0 && (
            <Tarjeta>
              <TarjetaTitulo titulo="Competencias que buscamos" descripcion="Nivel esperado en una escala de 1 (básico) a 5 (experto)." />
              <ul className="grid gap-2 px-5 py-4 sm:grid-cols-2">
                {p.puesto_competencia.map((c) => (
                  <li key={c.id_competencia} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm">
                    <span>{c.competencia.nombre}</span>
                    <span className="flex items-center gap-1">
                      {c.es_indispensable && <Insignia tono="ambar">Indispensable</Insignia>}
                      <Insignia tono="marca">Nivel {c.nivel_requerido}</Insignia>
                    </span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </div>

        <div className="space-y-6">
          <Tarjeta className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <GraduationCap className="size-4 text-marca-600" /> Formación
            </h2>
            <ul className="space-y-2 text-sm text-slate-700">
              {p.requisito_educacion.length === 0 && <li>Sin requisito específico.</li>}
              {p.requisito_educacion.map((r) => (
                <li key={r.id_requisito_educacion}>
                  {r.descripcion}{" "}
                  <span className="text-xs text-slate-500">
                    ({r.nivel_educativo.nombre}
                    {r.es_obligatorio ? ", obligatorio" : ""})
                  </span>
                </li>
              ))}
            </ul>
            <h2 className="mt-5 mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Timer className="size-4 text-marca-600" /> Experiencia
            </h2>
            <ul className="space-y-2 text-sm text-slate-700">
              {p.requisito_experiencia.length === 0 && <li>Sin requisito específico.</li>}
              {p.requisito_experiencia.map((r) => (
                <li key={r.id_requisito_experiencia}>{r.descripcion}</li>
              ))}
            </ul>
            {vacante.pregunta_vacante.length > 0 && (
              <>
                <h2 className="mt-5 mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ListChecks className="size-4 text-marca-600" /> Cuestionario
                </h2>
                <p className="text-sm text-slate-600">Al postularte vas a responder {vacante.pregunta_vacante.length} pregunta(s) breves de filtro.</p>
              </>
            )}
          </Tarjeta>
          <Tarjeta className="p-5 text-sm text-slate-600">
            Publicada el {fecha(vacante.fecha_apertura)}
            {vacante.fecha_cierre ? ` · Cierra el ${fecha(vacante.fecha_cierre)}` : ""}.
          </Tarjeta>
        </div>
      </div>
    </LayoutPortal>
  );
}
