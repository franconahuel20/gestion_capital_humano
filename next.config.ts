import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Salida autocontenida para la imagen Docker (node server.js)
  output: "standalone",
  poweredByHeader: false,
  agentRules: false,
  // Paquetes de Node que no conviene empaquetar (drivers y lectores de PDF/DOCX)
  serverExternalPackages: ["pg", "@prisma/adapter-pg", "unpdf", "mammoth", "bcryptjs"],
  // Certificado de la CA de Supabase: DATABASE_URL lo lee en tiempo de ejecución
  // (sslrootcert=certs/prod-ca-2021.crt), así que se incluye en cada función de Vercel.
  outputFileTracingIncludes: {
    "/**": ["./certs/**/*.crt"],
  },
  experimental: {
    // Formularios con archivos adjuntos (CV de hasta 5 MB)
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
