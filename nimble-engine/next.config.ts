import type { NextConfig } from "next";
import path from "node:path";
import { BASE_SECURITY_HEADERS, CORP_CROSS_ORIGIN, CORP_SAME_ORIGIN, SANDBOX_CSP, STATIC_CSP } from "./lib/security/headers.mjs";

const nextConfig: NextConfig = {
  /* config options here */
  // Masaüstü (Electron) paketi için kendi kendine yeten sunucu: .next/standalone/server.js
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd()),
  // Sunucu teknolojisini ilan etme
  poweredByHeader: false,
  // Üretimde kaynak haritası yayınlama
  productionBrowserSourceMaps: false,
  // next/image kullanılmıyor; optimizasyon API'si devre dışı (proxy ayrıca 404 döner)
  images: { unoptimized: true },

  async headers() {
    return [
      // Tüm yanıtlar (statik dosyalar dahil)
      { source: "/:path*", headers: BASE_SECURITY_HEADERS },
      // Kum havuzunun yüklediği iki yol dışında her şey yalnızca bu siteden kullanılabilir
      { source: "/((?!sandbox/|runtime/).*)", headers: [CORP_SAME_ORIGIN] },
      { source: "/(sandbox|runtime)/:path*", headers: [CORP_CROSS_ORIGIN] },
      // Oyun kum havuzu: yalnızca bu sitenin içinde, sandbox'lı iframe olarak açılabilir
      {
        source: "/sandbox/:path*",
        headers: [
          { key: "Content-Security-Policy", value: SANDBOX_CSP },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      // İndirilenler ve runtime: tarayıcıda belge olarak çalıştırılamaz
      {
        source: "/downloads/:path*",
        headers: [
          { key: "Content-Security-Policy", value: STATIC_CSP },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Disposition", value: "attachment" },
        ],
      },
      {
        source: "/runtime/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/monaco/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, immutable" }],
      },
    ];
  },
};

export default nextConfig;
