import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { EncabezadoPagina, Tarjeta } from "@/components/ui";
import { FormularioConEstado } from "@/components/formulario";
import { guardarCandidato } from "../acciones";
import { CamposCandidato } from "../campos-candidato";

export const metadata: Metadata = { title: "Nuevo candidato" };

export default async function NuevoCandidato() {
  await exigirPermiso("candidatos.crear");
  const niveles = await prisma.nivel_educativo.findMany({ orderBy: { orden: "asc" } });
  return (
    <>
      <EncabezadoPagina
        titulo="Nuevo candidato"
        descripcion="Cargá los datos básicos. Después podés evaluar sus competencias, subir su CV y postularlo a una vacante. Para crear candidatos a partir de varios CV usá el Repositorio de CV."
        volver={{ href: "/app/candidatos", texto: "Candidatos" }}
      />
      <Tarjeta className="p-5">
        <FormularioConEstado accion={guardarCandidato} textoBoton="Crear candidato" textoPendiente="Guardando…">
          <CamposCandidato niveles={niveles} />
        </FormularioConEstado>
      </Tarjeta>
    </>
  );
}
