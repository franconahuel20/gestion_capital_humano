import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { EncabezadoPagina } from "@/components/ui";
import { FormularioVacante } from "../formulario-vacante";

export const metadata: Metadata = { title: "Nueva vacante" };

export default async function NuevaVacante() {
  await exigirPermiso("vacantes.crear");
  const puestos = await prisma.puesto.findMany({ orderBy: { numero_en_manual: "asc" }, select: { id_puesto: true, codigo: true, denominacion: true } });
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <>
      <EncabezadoPagina
        titulo="Nueva vacante"
        descripcion="La vacante hereda el perfil del puesto (competencias, requisitos y palabras clave). Agregá preguntas de filtro si las necesitás."
        volver={{ href: "/app/vacantes", texto: "Vacantes" }}
      />
      <FormularioVacante
        puestos={puestos.map((p) => ({ id: p.id_puesto, nombre: `${p.codigo} · ${p.denominacion}` }))}
        inicial={{ idPuesto: "", fechaApertura: hoy, fechaCierre: "", cantidad: "1", tipoReclutamiento: "EXTERNO", estado: "ABIERTA", preguntas: [] }}
      />
    </>
  );
}
