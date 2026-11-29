//  ──────────────────────────────────────────────────────────────────────
//  📘 O QUE É: Configuração dos TESTES AUTOMÁTICOS (Vitest).
//  ⚙️  COMO FUNCIONA: `npm test` acha todo arquivo *.test.ts, roda e mostra o
//      que passou/falhou. `npm run test:cobertura` mostra quanto do código foi
//      exercitado. O "@" aponta para src/, igual ao resto do projeto.
//  🎓 NA BANCA: Os testes rodam também no deploy (amplify.yml): se algum
//      falhar, a versão nova NÃO vai para o ar.
//  ──────────────────────────────────────────────────────────────────────
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  // Testes das telas (.tsx): JSX do React 17+ sem precisar de "import React".
  esbuild: { jsx: "automatic" },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "prisma/**/*.test.ts"],
    environment: "node", // arquivos que precisam de tela usam "// @vitest-environment jsdom"
    coverage: {
      provider: "v8",
      // Todo o src entra na conta (site, painel e APIs) — nada escondido.
      // A meta da linha Web Apps (75% backend / 25% frontend) é conferida por
      // scripts/cobertura-camadas.mjs, que roda depois em `npm run test:cobertura`.
      include: ["src/**"],
      exclude: ["**/*.test.ts", "**/*.test.tsx", "src/test/**", "src/painel/estrutura.ts", "src/painel/tipos.ts"],
      // lcov = formato que o SonarCloud lê para mostrar a cobertura.
      reporter: ["text", "html", "json-summary", "lcov"],
    },
  },
});
