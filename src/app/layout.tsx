import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Z-Komik - Baca Manhwa, Manga, Manhua Bahasa Indonesia", template: "%s | Z-Komik" },
  description: "Baca Manhwa, Manga, dan Manhua berbahasa Indonesia dari banyak sumber. By: Zahwa_renZ",
};

export const viewport: Viewport = { themeColor: "#030817" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="antialiased">
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
