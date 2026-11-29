import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { EncabezadoPagina, Tarjeta } from "@/components/ui";
import { FormularioConEstado } from "@/components/formulario";
import { guardarCandidato } from "../../acciones";
import { CamposCandidato } from "../../campos-candidato";

export const metadata: Metadata = { title: "Editar candidato" };

export default async function EditarCandidato({ params }: { params: Promise<{ id: string }> }) {
  await exigirPermiso("candidatos.editar");
  const id = Number((await params).id);
  const candidato = Number.isInteger(id) ? await prisma.candidato.findUnique({ where: { id_candidato: id } }) : null;
  if (!candidato) notFound();
  const niveles = await prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } });
  return (
    <>
      <EncabezadoPagina
        titulo={`Editar: ${candidato.nombres} ${candidato.apellidos}`}
        descripcion="Al guardar se recalculan los puntajes de todas sus postulaciones."
        volver={{ href: `/app/candidatos/${id}`, texto: "Volver al perfil" }}
      />
      <Tarjeta className="p-5">
        <FormularioConEstado accion={guardarCandidato} textoBoton="Guardar cambios" textoPendiente="Guardando…">
          <CamposCandidato candidato={candidato} niveles={niveles} />
        </FormularioConEstado>
      </Tarjeta>
    </>
  );
}
