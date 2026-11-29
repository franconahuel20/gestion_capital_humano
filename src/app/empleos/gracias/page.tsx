import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { LayoutPortal } from "@/components/portal";
import { Tarjeta, claseBoton } from "@/components/ui";

export const metadata: Metadata = { title: "Postulación recibida" };

export default async function Gracias({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  const codigoSeguro = codigo && /^P-\d{6}$/.test(codigo) ? codigo : null;

  return (
    <LayoutPortal>
      <Tarjeta className="mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto mb-4 inline-flex rounded-full bg-emerald-50 p-3 text-emerald-600">
          <CircleCheck className="size-8" />
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">¡Recibimos tu postulación!</h1>
        {codigoSeguro && (
          <p className="mt-3 text-sm text-slate-600">
            Tu número de postulación es <strong className="font-mono text-slate-900">{codigoSeguro}</strong>. Guardalo para cualquier consulta.
          </p>
        )}
        <p className="mt-3 text-sm text-slate-600">
          El equipo de Recursos Humanos revisará tu perfil. Si avanzás en el proceso, te contactaremos por correo o teléfono.
        </p>
        <Link href="/" className={claseBoton("secundario", "md", "mt-6")}>
          Ver otras vacantes
        </Link>
      </Tarjeta>
    </LayoutPortal>
  );
}
