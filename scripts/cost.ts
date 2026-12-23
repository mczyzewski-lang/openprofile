import "./env";
import { ai, modelPricing } from "../src/config";

/**
 * Kalkulator kosztów zewnętrznego AI (opcjonalnego). Bez klucza koszt wynosi 0 — wyszukiwanie działa lokalnie.
 *   npm run cost -- --searches 50000 --experts 10000 --ai-share 0.3 --rerank-share 0.2
 * Ceny w src/config.ts (modelPricing) to wartości robocze: zweryfikuj je w aktualnym cenniku dostawcy.
 */
const arg = (name: string, def: number) => { const i = process.argv.indexOf(`--${name}`); return i > 0 && Number.isFinite(Number(process.argv[i + 1])) ? Number(process.argv[i + 1]) : def; };
const searches = arg("searches", 50_000);       // wyszukiwań miesięcznie
const experts = arg("experts", 10_000);         // profili w indeksie
const updates = arg("updates", 0.3);            // odsetek profili zmienianych w miesiącu
const aiShare = arg("ai-share", 0.3);           // odsetek zapytań, w których reguły nie wystarczą i pytamy model
const rerankShare = arg("rerank-share", 0.2);   // odsetek zapytań z ponownym uszeregowaniem przez model
const T = { queryEmbed: 80, profileEmbed: 600, interpretIn: 450, interpretOut: 120, rerankIn: 1800, rerankOut: 150 };

const P = modelPricing.perMillionUsd;
const usd = (tokensIn: number, tokensOut: number, p: { input: number; output: number }) => (tokensIn * p.input + tokensOut * p.output) / 1_000_000;
const rows: [string, number, string][] = [
  ["Indeksowanie profili (jednorazowo)", usd(experts * T.profileEmbed, 0, P.embedding), `${experts} profili × ${T.profileEmbed} tokenów`],
  ["Aktualizacje profili / mies.", usd(experts * updates * T.profileEmbed, 0, P.embedding), `${Math.round(experts * updates)} zmian`],
  ["Osadzenie zapytań / mies.", usd(searches * T.queryEmbed, 0, P.embedding), `${searches} zapytań × ${T.queryEmbed} tokenów`],
  ["Interpretacja przez model / mies.", usd(searches * aiShare * T.interpretIn, searches * aiShare * T.interpretOut, P.interpret), `${Math.round(searches * aiShare)} zapytań (${Math.round(aiShare * 100)}%)`],
  ["Ponowne szeregowanie / mies.", usd(searches * rerankShare * T.rerankIn, searches * rerankShare * T.rerankOut, P.rerank), `${Math.round(searches * rerankShare)} zapytań (${Math.round(rerankShare * 100)}%)`],
];
const monthly = rows.slice(1).reduce((a, r) => a + r[1], 0);
console.log(`Kalkulator kosztów AI — ceny z ${modelPricing.asOf} (${modelPricing.source})`);
console.log(`Modele: osadzenia ${ai.embeddingModel()}, interpretacja ${ai.interpretModel()}, szeregowanie ${ai.rerankModel()}\n`);
for (const [name, v, note] of rows) console.log(`  ${name.padEnd(38)} ${v.toFixed(2).padStart(9)} USD   ${note}`);
console.log(`\n  ${"Razem miesięcznie".padEnd(38)} ${monthly.toFixed(2).padStart(9)} USD`);
console.log(`  ${"Koszt jednego wyszukiwania".padEnd(38)} ${(monthly / Math.max(1, searches)).toFixed(5).padStart(9)} USD`);
console.log(`  ${"Dzienny limit w konfiguracji".padEnd(38)} ${ai.dailyBudgetUsd().toFixed(2).padStart(9)} USD (${(ai.dailyBudgetUsd() * 30).toFixed(0)} USD / 30 dni)`);
if (monthly > ai.dailyBudgetUsd() * 30) console.log("\n  Uwaga: prognoza przekracza limit — po jego wyczerpaniu wyszukiwanie wraca do trybu lokalnego (bez błędu dla użytkownika).");
console.log(`\nStan teraz: zewnętrzne AI ${ai.enabled() ? "WŁĄCZONE" : "wyłączone — koszt 0, działa wyszukiwanie lokalne"}.`);
