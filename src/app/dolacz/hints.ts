import type { AnswerKey } from "./api";

export type Question = { key: AnswerKey; q: string };

/** Pytania wywiadu — te same w trybie rozmowy i w formularzu. */
export const QUESTIONS: Question[] = [
  { key: "clients", q: "Z czym najczęściej przychodzą do Ciebie klienci?" },
  { key: "endToEnd", q: "Jakie sprawy prowadzisz od początku do końca?" },
  { key: "notDoing", q: "Jakich zleceń nie przyjmujesz?" },
  { key: "collaborators", q: "Z kim współpracujesz?" },
  { key: "proof", q: "Co potwierdza Twoje doświadczenie?" },
];

type HintSet = Record<AnswerKey, string> & { headline: string; service: string };

/** Przykłady dopasowane do branży. Służą wyłącznie jako podpowiedź w polu — nie trafiają do profilu. */
const HINTS: Record<string, HintSet> = {
  prawo: {
    clients: "Np. Spory między wspólnikami spółek z o.o. Umowy z kontrahentami. Windykacja należności od firm.",
    endToEnd: "Np. Reprezentuję klientów w sądzie w sporach gospodarczych — od wezwania do zapłaty po egzekucję.",
    notDoing: "Np. Nie prowadzę spraw karnych ani rozwodowych.",
    collaborators: "Np. Na stałe współpracuję z doradcą podatkowym i notariuszem.",
    proof: "Np. Wpis na listę radców prawnych OIRP od 2014 r. Studia podyplomowe z prawa spółek.",
    headline: "Pomagam wspólnikom i zarządom spółek rozwiązywać spory — w negocjacjach i przed sądem.",
    service: "Konsultacja prawna",
  },
  psychologia: {
    clients: "Np. Długotrwały stres i wypalenie zawodowe. Lęk przed wystąpieniami. Kryzys w związku.",
    endToEnd: "Np. Prowadzę terapię indywidualną dorosłych w nurcie poznawczo-behawioralnym — od konsultacji po zakończenie terapii.",
    notDoing: "Np. Nie pracuję z dziećmi poniżej 16 lat. Nie wystawiam opinii sądowych.",
    collaborators: "Np. Współpracuję z lekarzem psychiatrą, do którego w razie potrzeby kieruję na konsultację.",
    proof: "Np. Czteroletnie szkolenie psychoterapeutyczne. Regularna superwizja. 8 lat praktyki.",
    headline: "Pomagam dorosłym, którzy od dawna żyją w napięciu, odzyskać spokój i sen.",
    service: "Konsultacja psychologiczna",
  },
  podatki: {
    clients: "Np. Wybór formy opodatkowania. Rozliczenie sprzedaży za granicę. Kontrola z urzędu skarbowego.",
    endToEnd: "Np. Prowadzę postępowania podatkowe i reprezentuję klientów przed urzędem skarbowym.",
    notDoing: "Np. Nie prowadzę bieżącej księgowości ani kadr.",
    collaborators: "Np. Współpracuję z biurem rachunkowym i radcą prawnym.",
    proof: "Np. Wpis na listę doradców podatkowych KRDP od 2012 r. Doświadczenie w dziale podatkowym firmy doradczej.",
    headline: "Pomagam przedsiębiorcom uporządkować podatki przed zmianą formy działalności.",
    service: "Konsultacja podatkowa",
  },
  default: {
    clients: "Np. Opisz 2–4 typowe sytuacje, w których klienci zwracają się do Ciebie o pomoc.",
    endToEnd: "Np. Napisz, jakie zlecenia realizujesz samodzielnie, od pierwszej rozmowy do efektu.",
    notDoing: "Np. Wymień rodzaje zleceń, których nie przyjmujesz — oszczędzi to czas Tobie i klientom.",
    collaborators: "Np. Inni specjaliści, do których kierujesz klientów lub z którymi pracujesz wspólnie.",
    proof: "Np. Uprawnienia, certyfikaty, lata praktyki, ukończone szkolenia.",
    headline: "Pomagam … (komu?) w … (jakiej sytuacji?).",
    service: "Konsultacja",
  },
};

export const hintsFor = (category: string | null | undefined): HintSet => HINTS[category ?? ""] ?? HINTS.default;

const LEADS = /^(najczęściej|głównie|zwykle|przede wszystkim|zazwyczaj)\s+/i;
const VERBS = /^(prowadzę|zajmuję się|obsługuję|pomagam (w|przy|z)|specjalizuję się w|klienci przychodzą (do mnie )?z|przychodzą (do mnie )?z|wspieram( w)?|doradzam( w| przy)?)\s+/i;

/**
 * Prosty szkic zdania „Pomagam…” z pierwszej odpowiedzi — zwykłe reguły tekstowe, bez AI.
 * To punkt wyjścia: ekspert ma je dopracować własnymi słowami.
 */
export function headlineDraft(firstAnswer: string): string {
  const first = firstAnswer.split(/(?<=[.!?])\s+|\n+|;\s*/).map((s) => s.trim().replace(/^[-•–]\s*/, "")).find((s) => s.length >= 6);
  if (!first) return "";
  let s = first.replace(/[.!?]+$/, "");
  if (/^pomagam\b/i.test(s)) return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`.slice(0, 180);
  s = s.replace(LEADS, "").replace(VERBS, "");
  // Zostawiamy wielką literę tylko w skrótowcach i nazwach własnych pisanych wersalikami.
  if (!/^[A-ZĄĆĘŁŃÓŚŹŻ]{2,}/.test(s)) s = s.charAt(0).toLowerCase() + s.slice(1);
  return `Pomagam w sprawach: ${s}.`.slice(0, 180);
}
