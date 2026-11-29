"use client";

import { useActionState } from "react";
import { Lock, Mail } from "lucide-react";
import { iniciarSesion, type EstadoLogin } from "./acciones";
import { BotonEnviar } from "@/components/formulario";
import { Aviso } from "@/components/ui";

export function FormularioLogin({ siguiente }: { siguiente: string }) {
  const [estado, accion] = useActionState<EstadoLogin, FormData>(iniciarSesion, null);

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="siguiente" value={siguiente} />
      <div>
        <label htmlFor="correo" className="etiqueta">
          Correo electrónico
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
          <input id="correo" name="correo" type="email" autoComplete="username" required className="input pl-9" placeholder="usuario@empresa.com" />
        </div>
      </div>
      <div>
        <label htmlFor="contrasena" className="etiqueta">
          Contraseña
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
          <input id="contrasena" name="contrasena" type="password" autoComplete="current-password" required className="input pl-9" />
        </div>
      </div>
      {estado?.error && <Aviso tipo="error">{estado.error}</Aviso>}
      <BotonEnviar className="w-full" textoPendiente="Verificando…">
        Ingresar
      </BotonEnviar>
    </form>
  );
}
