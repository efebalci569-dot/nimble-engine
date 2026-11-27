import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Paketlenmiş runtime (npm run build:runtime çıktısı)
    "public/runtime/**",
    // Kendi sunucumuzdan servis edilen Monaco kopyası (npm run copy:monaco)
    "public/monaco/**",
    // Masaüstü paketi (Electron) ve onun kopyaladığı sunucu çıktısı
    "desktop/**",
  ]),
]);

export default eslintConfig;
