/**
 * MaskLight: ESLint config.
 *
 * Recommended JavaScript and TypeScript rules, with Prettier handling formatting. The editor's
 * React code also gets the rules of React hooks and the accessibility rules for JSX
 * (eslint-plugin-jsx-a11y-x, the ESLint community's maintained edition of jsx-a11y, which
 * supports ESLint 10).
 */

import js from "@eslint/js";
import tseslint from "typescript-eslint";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", "public/**", "python/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    // Node globals for tests, scripts, and config files. Browser globals only for the site (src/).
    languageOptions: { globals: globals.node },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
  // The Python worker runs in a Web Worker, not on the page.
  {
    files: ["src/editor/engine/worker.ts"],
    languageOptions: { globals: globals.worker },
  },
  { files: ["src/**/*.tsx"], ...reactHooks.configs.flat.recommended },
  { files: ["src/**/*.tsx"], ...jsxA11y.configs.recommended },
  prettier,
);
