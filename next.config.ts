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
  experimental: {
    // Formularios con archivos adjuntos (CV de hasta 5 MB)
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
