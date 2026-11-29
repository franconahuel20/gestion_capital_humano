"use client";

import { useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Aviso, claseBoton } from "@/components/ui";

export type EstadoAccion = { ok?: string; error?: string; ts?: number } | null;

/** Botón de envío que se deshabilita mientras el formulario se procesa. */
export function BotonEnviar({
  children,
  textoPendiente = "Guardando…",
  variante = "primario",
  tamano = "md",
  className,
  ...props
}: ComponentProps<"button"> & {
  textoPendiente?: string;
  variante?: "primario" | "secundario" | "fantasma" | "peligro" | "exito";
  tamano?: "sm" | "md";
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || props.disabled} className={claseBoton(variante, tamano, className)} {...props}>
      {pending ? textoPendiente : children}
    </button>
  );
}

/** Mensaje de resultado de una Server Action (éxito o error). */
export function MensajeEstado({ estado, className }: { estado: EstadoAccion; className?: string }) {
  if (!estado?.ok && !estado?.error) return null;
  return (
    <Aviso tipo={estado.error ? "error" : "exito"} className={className}>
      {estado.error ?? estado.ok}
    </Aviso>
  );
}

type AccionServidor = (previo: EstadoAccion, formData: FormData) => Promise<EstadoAccion>;

/**
 * Formulario genérico para Server Actions: los campos llegan como children
 * (renderizados en el servidor) y el resultado se muestra arriba del botón.
 */
export function FormularioConEstado({
  accion,
  children,
  textoBoton,
  textoPendiente,
  variante = "primario",
  tamano = "md",
  className,
  confirmar,
  limpiar,
}: {
  accion: AccionServidor;
  children: ReactNode;
  textoBoton: ReactNode;
  textoPendiente?: string;
  variante?: "primario" | "secundario" | "fantasma" | "peligro" | "exito";
  tamano?: "sm" | "md";
  className?: string;
  confirmar?: string;
  limpiar?: boolean;
}) {
  const [estado, despachar] = useActionState<EstadoAccion, FormData>(accion, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (limpiar && estado?.ok) ref.current?.reset();
  }, [estado, limpiar]);
  return (
    <form
      ref={ref}
      action={despachar}
      className={className}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <BotonEnviar variante={variante} tamano={tamano} textoPendiente={textoPendiente}>
          {textoBoton}
        </BotonEnviar>
        <MensajeEstado estado={estado} className="flex-1 py-1.5" />
      </div>
    </form>
  );
}

/** Formulario que pide confirmación antes de enviar (acciones irreversibles). */
export function FormularioConfirmado({
  mensaje,
  children,
  ...props
}: ComponentProps<"form"> & { mensaje: string; children: ReactNode }) {
  return (
    <form
      {...props}
      onSubmit={(e) => {
        if (!window.confirm(mensaje)) e.preventDefault();
      }}
    >
      {children}
    </form>
  );
}

/** Limpia el formulario cuando la acción terminó bien. */
export function useLimpiarAlGuardar(estado: EstadoAccion) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) ref.current?.reset();
  }, [estado]);
  return ref;
}
