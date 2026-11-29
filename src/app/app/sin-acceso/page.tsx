import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { BotonEnlace, Tarjeta } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Acceso denegado" };

export default async function SinAcceso({ searchParams }: { searchParams: Promise<{ permiso?: string }> }) {
  const usuario = await exigirUsuario();
  const { permiso } = await searchParams;
  const inicio = usuario.modulos[0]?.ruta ?? "/app/perfil";

  return (
    <Tarjeta className="mx-auto mt-10 max-w-lg p-8 text-center">
      <div className="mx-auto mb-4 inline-flex rounded-full bg-rose-50 p-3 text-rose-600">
        <Lock className="size-6" />
      </div>
      <h1 className="text-xl font-semibold text-slate-900">No tenés acceso a esta sección</h1>
      <p className="mt-2 text-sm text-slate-500">
        Tu usuario no tiene el permiso necesario
        {permiso ? (
          <>
            {" "}
            (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{permiso}</code>)
          </>
        ) : null}
        . Si lo necesitás, pedíselo al superusuario o al administrador de seguridad.
      </p>
      <BotonEnlace href={inicio} variante="secundario" className="mt-6">
        Volver al inicio
      </BotonEnlace>
    </Tarjeta>
  );
}
