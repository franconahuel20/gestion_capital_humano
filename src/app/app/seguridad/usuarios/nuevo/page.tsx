import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { FormularioConEstado } from "@/components/formulario";
import { EncabezadoPagina, Tarjeta } from "@/components/ui";
import { guardarUsuario } from "../../acciones";
import { CamposUsuario } from "../../campos-usuario";

export const metadata: Metadata = { title: "Nuevo usuario" };

export default async function NuevoUsuario() {
  const actor = await exigirPermiso("usuarios.gestionar");
  const [roles, empleados] = await Promise.all([
    prisma.rol.findMany({ orderBy: { nombre: "asc" } }),
    prisma.empleado.findMany({ where: { usuario: null }, orderBy: { legajo: "asc" } }),
  ]);
  return (
    <>
      <EncabezadoPagina titulo="Nuevo usuario" descripcion="El usuario ingresa con su correo y la contraseña inicial. Después podés ajustar sus permisos individuales." volver={{ href: "/app/seguridad", texto: "Usuarios" }} />
      <Tarjeta className="p-5">
        <FormularioConEstado accion={guardarUsuario} textoBoton="Crear usuario" textoPendiente="Creando…">
          <CamposUsuario
            roles={roles}
            rolesAsignados={new Set()}
            empleados={empleados.map((e) => ({ id_empleado: e.id_empleado, legajo: e.legajo, nombre: `${e.apellidos}, ${e.nombres}` }))}
            puedeSuperusuario={actor.esSuperusuario}
          />
        </FormularioConEstado>
      </Tarjeta>
    </>
  );
}
