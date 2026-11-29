import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirPermiso } from "@/lib/auth/session";
import { EncabezadoPagina, Insignia, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Puestos" };

export default async function Puestos() {
  await exigirPermiso("modulo.puestos");
  const puestos = await prisma.$queryRaw<
    {
      id_puesto: number;
      codigo: string;
      denominacion: string;
      unidad: string;
      nivel: string;
      superior: string | null;
      plazas: number;
      ocupadas: number;
      competencias: number;
      palabras: number;
      vacantes: number;
      personalizado: boolean;
    }[]
  >`
    SELECT p.id_puesto, p.codigo, p.denominacion, u.nombre AS unidad, n.nombre AS nivel, s.denominacion AS superior,
           p.plazas_autorizadas::int AS plazas,
           (SELECT count(*)::int FROM ocupacion_puesto o WHERE o.id_puesto = p.id_puesto AND o.fecha_fin IS NULL) AS ocupadas,
           (SELECT count(*)::int FROM puesto_competencia pc WHERE pc.id_puesto = p.id_puesto) AS competencias,
           (SELECT count(*)::int FROM palabra_clave_puesto k WHERE k.id_puesto = p.id_puesto) AS palabras,
           (SELECT count(*)::int FROM vacante v WHERE v.id_puesto = p.id_puesto AND v.estado IN ('ABIERTA','EN_SELECCION')) AS vacantes,
           w.personalizado
    FROM puesto p
    JOIN unidad_organizativa u ON u.id_unidad = p.id_unidad
    JOIN nivel_jerarquico n ON n.id_nivel = p.id_nivel
    LEFT JOIN puesto s ON s.id_puesto = p.id_puesto_superior
    JOIN vw_pesos_puesto w ON w.id_puesto = p.id_puesto
    ORDER BY p.numero_en_manual`;

  return (
    <>
      <EncabezadoPagina
        titulo="Puestos y perfil ATS"
        descripcion="Los 20 perfiles del Manual de Organización de la Dirección de Informática. Cada perfil define qué evalúa el ATS: competencias, requisitos, palabras clave y pesos."
      />
      <Tarjeta>
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Puesto</th>
                <th>Unidad</th>
                <th>Nivel</th>
                <th className="text-right">Plazas</th>
                <th>Perfil ATS</th>
                <th className="text-right">Vacantes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {puestos.map((p) => (
                <tr key={p.id_puesto}>
                  <td>
                    <Link href={`/app/puestos/${p.id_puesto}`} className="font-medium text-marca-700 hover:underline">
                      {p.denominacion}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {p.codigo}
                      {p.superior ? ` · reporta a ${p.superior}` : ""}
                    </p>
                  </td>
                  <td className="text-xs">{p.unidad}</td>
                  <td className="text-xs">{p.nivel}</td>
                  <td className="text-right tabular-nums">
                    {p.ocupadas}/{p.plazas}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <Insignia tono={p.competencias ? "marca" : "gris"}>{p.competencias} competencias</Insignia>
                      <Insignia tono={p.palabras ? "marca" : "gris"}>{p.palabras} palabras clave</Insignia>
                      {p.personalizado && <Insignia tono="violeta">pesos propios</Insignia>}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{p.vacantes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
