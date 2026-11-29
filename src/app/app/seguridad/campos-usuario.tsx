import type { usuario } from "@/generated/prisma/client";

export function CamposUsuario({
  usuario,
  roles,
  rolesAsignados,
  empleados,
  puedeSuperusuario,
}: {
  usuario?: usuario | null;
  roles: { id_rol: number; nombre: string; descripcion: string | null }[];
  rolesAsignados: Set<number>;
  empleados: { id_empleado: number; legajo: string; nombre: string }[];
  puedeSuperusuario: boolean;
}) {
  return (
    <div className="mb-5 space-y-5">
      {usuario && <input type="hidden" name="idUsuario" value={usuario.id_usuario} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="etiqueta" htmlFor="nombre">Nombre completo *</label>
          <input id="nombre" name="nombre" className="input" required maxLength={150} defaultValue={usuario?.nombre_completo} />
        </div>
        <div>
          <label className="etiqueta" htmlFor="correo">Correo (usuario de ingreso) *</label>
          <input id="correo" name="correo" type="email" className="input" required maxLength={120} defaultValue={usuario?.correo} autoComplete="off" />
        </div>
        <div>
          <label className="etiqueta" htmlFor="contrasena">{usuario ? "Nueva contraseña (dejar vacío para no cambiarla)" : "Contraseña inicial *"}</label>
          <input id="contrasena" name="contrasena" type="password" className="input" minLength={8} maxLength={72} autoComplete="new-password" required={!usuario} />
          <p className="mt-1 text-xs text-slate-500">Mínimo 8 caracteres, con letras y al menos un número o símbolo.</p>
        </div>
        <div>
          <label className="etiqueta" htmlFor="idEmpleado">Empleado asociado</label>
          <select id="idEmpleado" name="idEmpleado" className="input" defaultValue={usuario?.id_empleado ?? ""}>
            <option value="">Ninguno</option>
            {empleados.map((e) => (
              <option key={e.id_empleado} value={e.id_empleado}>
                {e.legajo} · {e.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="activo" defaultChecked={usuario?.activo ?? true} /> Usuario activo (puede iniciar sesión)
        </label>
        {puedeSuperusuario && (
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="superusuario" defaultChecked={usuario?.es_superusuario ?? false} /> Superusuario (todos los permisos)
          </label>
        )}
      </div>
      <fieldset>
        <legend className="etiqueta">Roles</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {roles.map((r) => (
            <label key={r.id_rol} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <input type="checkbox" name="rol" value={r.id_rol} defaultChecked={rolesAsignados.has(r.id_rol)} className="mt-0.5" />
              <span>
                <span className="font-medium text-slate-800">{r.nombre}</span>
                {r.descripcion && <span className="block text-xs text-slate-500">{r.descripcion}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
