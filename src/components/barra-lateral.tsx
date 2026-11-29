"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Briefcase,
  ClipboardList,
  Database,
  FolderOpen,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ModuloMenu } from "@/lib/auth/session";
import { cn, iniciales } from "@/lib/formato";

const ICONOS: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  briefcase: Briefcase,
  users: Users,
  sparkles: Sparkles,
  "folder-open": FolderOpen,
  "clipboard-list": ClipboardList,
  "id-card": IdCard,
  database: Database,
  shield: ShieldCheck,
  history: ScrollText,
};

export function BarraLateral({
  modulos,
  nombre,
  correo,
  esSuperusuario,
  accionCerrarSesion,
}: {
  modulos: ModuloMenu[];
  nombre: string;
  correo: string;
  esSuperusuario: boolean;
  accionCerrarSesion: () => Promise<void>;
}) {
  const ruta = usePathname();
  const [abierta, setAbierta] = useState(false);

  const activo = (r: string) => (r === "/app" ? ruta === "/app" : ruta === r || ruta.startsWith(`${r}/`));

  const contenido = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-marca-600 text-sm font-bold text-white">GCH</div>
        <div>
          <p className="text-sm font-semibold text-white">GCH Talento</p>
          <p className="text-xs text-slate-400">Capital humano · ATS</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Módulos">
        {modulos.map((m) => {
          const Icono = ICONOS[m.icono ?? ""] ?? LayoutDashboard;
          return (
            <Link
              key={m.codigo}
              href={m.ruta}
              onClick={() => setAbierta(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                activo(m.ruta) ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icono className="size-4 shrink-0" />
              {m.nombre}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link
          href="/app/perfil"
          onClick={() => setAbierta(false)}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
            activo("/app/perfil") ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5",
          )}
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-marca-500 text-xs font-semibold text-white">
            {iniciales(nombre) || <UserRound className="size-4" />}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-white">{nombre}</p>
            <p className="truncate text-xs text-slate-400">{esSuperusuario ? "Superusuario" : correo}</p>
          </div>
        </Link>
        <form action={accionCerrarSesion}>
          <button type="submit" className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white">
            <LogOut className="size-4" />
            Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <span className="font-semibold text-slate-900">GCH Talento</span>
        <button type="button" onClick={() => setAbierta(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Abrir menú">
          <Menu className="size-5" />
        </button>
      </div>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-slate-900 lg:block">{contenido}</aside>
      {abierta && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setAbierta(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-slate-900">
            <button type="button" onClick={() => setAbierta(false)} className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-300 hover:bg-white/10" aria-label="Cerrar menú">
              <X className="size-5" />
            </button>
            {contenido}
          </aside>
        </div>
      )}
    </>
  );
}
