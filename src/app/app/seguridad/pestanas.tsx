"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/formato";

export function PestanasSeguridad() {
  const ruta = usePathname();
  const pestanas = [
    { href: "/app/seguridad", texto: "Usuarios", activa: ruta === "/app/seguridad" || ruta.startsWith("/app/seguridad/usuarios") },
    { href: "/app/seguridad/roles", texto: "Roles y permisos", activa: ruta.startsWith("/app/seguridad/roles") },
  ];
  return (
    <nav className="mb-6 flex gap-1 border-b border-slate-200" aria-label="Secciones de seguridad">
      {pestanas.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          className={cn(
            "-mb-px border-b-2 px-4 py-2 text-sm font-medium",
            p.activa ? "border-marca-600 text-marca-700" : "border-transparent text-slate-500 hover:text-slate-800",
          )}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
