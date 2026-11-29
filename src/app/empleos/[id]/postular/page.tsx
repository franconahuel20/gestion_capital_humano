import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { LayoutPortal } from "@/components/portal";
import { Aviso } from "@/components/ui";
import { FormularioPostulacion } from "./formulario-postulacion";

export const metadata: Metadata = { title: "Postularme" };

export default async function PaginaPostular({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const vacante = await prisma.vacante.findUnique({
    where: { id_vacante: id },
    include: {
      puesto: { include: { puesto_competencia: { select: { id_competencia: true } } } },
      pregunta_vacante: { orderBy: { orden: "asc" } },
    },
  });
  if (!vacante) notFound();

  const [niveles, competencias] = await Promise.all([
    prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } }),
    prisma.competencia.findMany({ orderBy: { nombre: "asc" } }),
  ]);
  const requeridas = new Set(vacante.puesto.puesto_competencia.map((c) => c.id_competencia));
  const abierta = vacante.estado === "ABIERTA" || vacante.estado === "EN_SELECCION";

  return (
    <LayoutPortal>
      <Link href={`/empleos/${vacante.id_vacante}`} className="text-sm font-medium text-marca-600 hover:text-marca-700">
        ← Volver a la vacante
      </Link>
      <h1 className="mt-3 text-2xl font-semibold text-slate-900">Postulación: {vacante.puesto.denominacion}</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">Los campos con * son obligatorios. Tu postulación se evalúa automáticamente contra el perfil del puesto.</p>
      {abierta ? (
        <FormularioPostulacion
          idVacante={vacante.id_vacante}
          niveles={niveles.map((n) => ({ id: n.id_nivel_educativo, nombre: n.nombre }))}
          competencias={competencias
            .map((c) => ({ id: c.id_competencia, nombre: c.nombre, requerida: requeridas.has(c.id_competencia) }))
            .sort((a, b) => Number(b.requerida) - Number(a.requerida))}
          preguntas={vacante.pregunta_vacante.map((p) => ({ id: p.id_pregunta, texto: p.texto, tipo: p.tipo }))}
        />
      ) : (
        <Aviso tipo="advertencia">Esta vacante ya no recibe postulaciones.</Aviso>
      )}
    </LayoutPortal>
  );
}
