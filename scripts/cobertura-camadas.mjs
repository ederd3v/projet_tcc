//  ──────────────────────────────────────────────────────────────────────
//  📘 O QUE É: Confere a META DE COBERTURA da linha Web Apps (Portfólio Católica SC):
//      75% no backend e 25% no frontend.
//  ⚙️  COMO FUNCIONA: lê coverage/coverage-summary.json (gerado pelo
//      `vitest run --coverage`), separa os arquivos em backend e frontend e soma
//      as linhas cobertas. Se alguma camada ficar abaixo da meta, sai com erro
//      (código 1) — no GitHub Actions isso REPROVA o pipeline.
//  🎓 NA BANCA: backend = o que roda só no servidor (APIs em src/app/api, regras e
//      login em src/lib, o porteiro src/middleware.ts). Frontend = todo o resto do
//      src: páginas e componentes do site (React) e o painel (src/painel).
//  ──────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import path from "node:path";

const META = { backend: 75, frontend: 25 };
const raiz = process.cwd();
const resumo = JSON.parse(readFileSync(path.join(raiz, "coverage/coverage-summary.json"), "utf8"));

const camada = (arquivo) =>
  arquivo.startsWith("src/app/api/") || arquivo.startsWith("src/lib/") || arquivo === "src/middleware.ts"
    ? "backend"
    : "frontend";

const soma = { backend: { cobertas: 0, total: 0 }, frontend: { cobertas: 0, total: 0 } };
for (const [arquivo, v] of Object.entries(resumo)) {
  if (arquivo === "total") continue;
  const c = soma[camada(path.relative(raiz, arquivo).replace(/\\/g, "/"))];
  c.cobertas += v.lines.covered;
  c.total += v.lines.total;
}

let reprovou = false;
console.log("\nCobertura por camada (meta da linha Web Apps):");
for (const nome of ["backend", "frontend"]) {
  const { cobertas, total } = soma[nome];
  const pct = total ? (100 * cobertas) / total : 0;
  const ok = pct >= META[nome];
  if (!ok) reprovou = true;
  console.log(`  ${ok ? "✅" : "❌"} ${nome.padEnd(8)} ${pct.toFixed(1).padStart(5)}%  (${cobertas}/${total} linhas · meta ${META[nome]}%)`);
}
console.log("");
process.exit(reprovou ? 1 : 0);
