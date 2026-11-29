import { BarraLateral } from "@/components/barra-lateral";
import { exigirUsuario } from "@/lib/auth/session";
import { cerrarSesion } from "@/app/login/acciones";

export default async function LayoutPrivado({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();

  return (
    <div className="min-h-screen">
      <BarraLateral
        modulos={usuario.modulos}
        nombre={usuario.nombre}
        correo={usuario.correo}
        esSuperusuario={usuario.esSuperusuario}
        accionCerrarSesion={cerrarSesion}
      />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
