import { exigirPermiso } from "@/lib/auth/session";
import { PestanasSeguridad } from "./pestanas";

export default async function LayoutSeguridad({ children }: { children: React.ReactNode }) {
  await exigirPermiso("modulo.seguridad");
  return (
    <>
      <PestanasSeguridad />
      {children}
    </>
  );
}
