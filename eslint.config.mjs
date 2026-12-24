import { defineConfig, globalIgnores } from "eslint/config";
import siguiente from "eslint-config-next/core-web-vitals";
import tipos from "eslint-config-next/typescript";

export default defineConfig([
  ...siguiente,
  ...tipos,
  {
    rules: {
      // Los íconos del juego ya vienen chicos y de su propio servidor: pasarlos por el optimizador no suma nada.
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": ["error", { args: "after-used", argsIgnorePattern: "^_|^todo$|^igual$" }],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts", "supabase/**"]),
]);
