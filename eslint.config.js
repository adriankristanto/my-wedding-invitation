import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/dist/**",
    "**/build/**",
    "**/coverage/**",
    "**/node_modules/**"
  ]),

  // Base JS + TypeScript rules across the entire monorepo
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_"
        }
      ]
    }
  },

  // Node.js environment (Express API + root/build config files)
  {
    files: ["apps/api/**/*.ts", "*.config.{js,ts}", "apps/web/vite.config.ts"],
    languageOptions: {
      globals: globals.node
    }
  },

  // Browser + React + WCAG accessibility rules (Web app only)
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    extends: [
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended
    ],
    languageOptions: {
      globals: globals.browser
    }
  },

  // Must stay last: disables ESLint formatting rules that conflict with Prettier
  eslintConfigPrettier
]);
