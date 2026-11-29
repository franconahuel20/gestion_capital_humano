import Link from "next/link";
import type { ReactNode } from "react";

export function EncabezadoPortal() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-marca-600 text-sm font-bold text-white">GCH</span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Trabajá con nosotros</span>
            <span className="block text-xs text-slate-500">Registro Nacional de las Personas Naturales</span>
          </span>
        </Link>
        <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-marca-700 hover:bg-marca-50">
          Acceso RRHH
        </Link>
      </div>
    </header>
  );
}

export function PiePortal() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 sm:px-6">
        Tus datos se usan solo para el proceso de selección y se tratan de forma confidencial. GCH Talento · Gestión del Capital Humano.
      </div>
    </footer>
  );
}

export function LayoutPortal({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <EncabezadoPortal />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <PiePortal />
    </div>
  );
}
