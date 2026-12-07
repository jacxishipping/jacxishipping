import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    // Legacy baseline: most pre-existing application code predates strict
    // typing. Keep these rules reported as warnings and tighten them per
    // redesign slice instead of blocking the whole workspace.
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-require-imports": "warn",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "mobile/**",
    ".superpowers/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);
