import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { obtenerUsuario } from "@/lib/auth/session";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Ingresar" };

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destino = next?.startsWith("/app") && !next.startsWith("//") ? next : "/app";
  if (await obtenerUsuario()) redirect(destino);

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-marca-900 via-marca-700 to-marca-600 p-12 text-white lg:flex">
        <Link href="/" className="text-lg font-semibold">
          GCH Talento
        </Link>
        <div>
          <h1 className="text-4xl leading-tight font-semibold">Gestión del capital humano con ponderación inteligente de candidatos</h1>
          <p className="mt-4 max-w-lg text-marca-100">
            Perfiles de puesto del manual de organización, vacantes con cuestionarios de filtro, repositorio de CV y un ranking ATS
            que explica por qué cada candidato obtiene su puntaje.
          </p>
        </div>
        <p className="text-sm text-marca-100">Dirección de Informática · Registro Nacional de las Personas Naturales</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="mb-4 inline-flex rounded-xl bg-marca-50 p-3 text-marca-600">
              <ShieldCheck className="size-6" />
            </div>
            <h2 className="text-2xl font-semibold text-slate-900">Ingresar al sistema</h2>
            <p className="mt-1 text-sm text-slate-500">Acceso para el personal de RRHH y usuarios autorizados.</p>
          </div>
          <FormularioLogin siguiente={destino} />
          <p className="mt-6 text-center text-sm text-slate-500">
            ¿Buscás empleo?{" "}
            <Link href="/" className="font-medium text-marca-600 hover:text-marca-700">
              Ver vacantes abiertas
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
