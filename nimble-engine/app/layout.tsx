import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { connection } from "next/server";

// Arayüz: IBM Plex Sans (küçük boyutta okunaklı, Türkçe karakterleri tam). Kod: JetBrains Mono.
const uiFont = IBM_Plex_Sans({
  variable: "--font-ui",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

const codeFont = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Nimble Engine",
  description: "Web tabanlı 2D oyun motoru",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Güvenlik: her istek dinamik render edilir; böylece proxy.ts'in ürettiği CSP nonce'u
  // Next.js'in tüm script etiketlerine uygulanır (statik sayfada nonce olamaz).
  await connection();
  return (
    <html lang="tr" className={`${uiFont.variable} ${codeFont.variable} h-full`}>
      <body className="h-full m-0 p-0">{children}</body>
    </html>
  );
}
