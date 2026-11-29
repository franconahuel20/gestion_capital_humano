import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { EncabezadoPagina } from "@/components/ui";
import { FormularioVacante } from "../../formulario-vacante";

export const metadata: Metadata = { title: "Editar vacante" };

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function EditarVacante({ params }: { params: Promise<{ id: string }> }) {
  await exigirPermiso("vacantes.editar");
  const id = Number((await params).id);
  const vacante = Number.isInteger(id)
    ? await prisma.vacante.findUnique({ where: { id_vacante: id }, include: { pregunta_vacante: { orderBy: { orden: "asc" } } } })
    : null;
  if (!vacante) notFound();
  const puestos = await prisma.puesto.findMany({ orderBy: { numero_en_manual: "asc" }, select: { id_puesto: true, codigo: true, denominacion: true } });

  return (
    <>
      <EncabezadoPagina titulo={`Editar vacante #${vacante.id_vacante}`} volver={{ href: `/app/vacantes/${vacante.id_vacante}`, texto: "Volver al ranking" }} />
      <FormularioVacante
        puestos={puestos.map((p) => ({ id: p.id_puesto, nombre: `${p.codigo} · ${p.denominacion}` }))}
        inicial={{
          idVacante: vacante.id_vacante,
          idPuesto: String(vacante.id_puesto),
          fechaApertura: iso(vacante.fecha_apertura),
          fechaCierre: iso(vacante.fecha_cierre),
          cantidad: String(vacante.cantidad),
          tipoReclutamiento: vacante.tipo_reclutamiento,
          estado: vacante.estado,
          preguntas: vacante.pregunta_vacante.map((p) => ({
            id: p.id_pregunta,
            texto: p.texto,
            tipo: p.tipo,
            respuestaEsperada: p.respuesta_esperada ?? "",
            esExcluyente: p.es_excluyente,
            peso: p.peso,
          })),
        }}
      />
    </>
  );
}
