import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GCH Talento", template: "%s · GCH Talento" },
  description: "Sistema de gestión del capital humano y del talento con ponderación ATS de candidatos.",
  applicationName: "GCH Talento",
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
