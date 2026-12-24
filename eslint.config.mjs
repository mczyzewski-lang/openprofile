import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  { ignores: [".next-build/**", ".next-host/**", ".scratch/**", "playwright-report/**", "test-results/**", ".next/**", "node_modules/**", "next-env.d.ts", "test-results/**", "playwright-report/**", "data/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];
export default config;
