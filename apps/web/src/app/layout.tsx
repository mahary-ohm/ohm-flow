import type { Metadata } from "next";
import { Toaster } from "sonner";
import { OhmFlowApp } from "../components/ohmflow-app";
import "./globals.css";

export const metadata: Metadata = {
  title: "OhmFlow | Centre de support",
  description: "Espace interne de suivi des demandes Ohm Énergie.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        {/* L'application vit dans le layout pour rester montée entre les navigations. */}
        <OhmFlowApp />
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
