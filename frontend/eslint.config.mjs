import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      // 1. Architectural Boundary: UI components cannot import raw API clients directly
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/api",
              importNames: ["api", "default"],
              message: "Do not import api directly in UI components. Use TanStack Query hooks from @/hooks/queries or @/hooks/mutations.",
            },
            {
              name: "@/lib/adminApi",
              importNames: ["adminApi", "default"],
              message: "Do not import adminApi directly in UI components. Use TanStack Query hooks from @/hooks/queries or @/hooks/mutations.",
            },
          ],
        },
      ],

      // 2. Comprehensive AST selector catching direct calls inside useEffect (including React.useEffect)
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression:matches([callee.name='useEffect'], [callee.object.name='React'][callee.property.name='useEffect']) CallExpression:matches([callee.object.name='api'], [callee.object.name='adminApi'], [callee.name='fetch'])",
          message: "Do not execute network calls inside useEffect. Wrap in useQuery or useMutation.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
