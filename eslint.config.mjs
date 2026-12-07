import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import jest from "eslint-plugin-jest";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";

export default defineConfig([
    globalIgnores(["**/*.{js,cjs,mjs}", "**/*.d.ts", "**/__results__/**"]),
    {
        files: ["**/*.ts"],
        extends: [js.configs.recommended, tsPlugin.configs["flat/recommended"]],
        languageOptions: {
            ecmaVersion: 2021,
            globals: globals.node,
            parserOptions: {
                project: ["./tsconfig.json", "./__tests__/test-tsconfig.json"],
                tsconfigRootDir: import.meta.dirname
            }
        },
        plugins: { "@stylistic": stylistic, "unused-imports": unusedImports },
        rules: {
            "@stylistic/comma-dangle": ["warn", "only-multiline"],
            "@stylistic/indent": ["warn", 4],
            "@stylistic/max-len": ["warn", 150],
            "@stylistic/no-multiple-empty-lines": "warn",
            "@stylistic/no-trailing-spaces": "warn",
            "@stylistic/semi": "warn",
            "no-console": "error",
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-magic-numbers": ["warn", {
                ignore: [-1, 0, 1, 2],
                ignoreDefaultValues: true,
                ignoreReadonlyClassProperties: true
            }],
            "@typescript-eslint/no-require-imports": "off",
            "@typescript-eslint/no-unused-expressions": ["error", { allowTernary: true }],
            "@typescript-eslint/no-unused-vars": "off",
            "unused-imports/no-unused-imports": "warn",
            "unused-imports/no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }]
        }
    },
    {
        files: ["**/__tests__/**/*.ts"],
        extends: [jest.configs["flat/recommended"]],
        rules: {
            "@typescript-eslint/no-deprecated": "error",
            "@typescript-eslint/no-magic-numbers": "off",
            "jest/expect-expect": ["warn", { assertFunctionNames: ["expect*", "**.*expect*"] }],
            "jest/no-conditional-expect": "off",
            "jest/no-standalone-expect": "off",
            "unused-imports/no-unused-vars": "off"
        }
    }
]);
