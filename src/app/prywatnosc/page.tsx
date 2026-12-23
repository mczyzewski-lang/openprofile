import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { brand } from "@/config";

export const metadata: Metadata = { title: "Prywatność", robots: { index: false } };

export default function Page() {
  return (
    <Prose title="Prywatność" draft lead={`Jak ${brand.name} obchodzi się z opisem Twojej sytuacji i danymi rezerwacji.`}>
      <h2>Opis sytuacji</h2>
      <ul>
        <li>Opis wysyłasz w treści żądania, a nie w adresie strony. Nie trafia do historii przeglądarki, odnośników ani narzędzi reklamowych.</li>
        <li>Nie zapisujemy treści opisu w bazie ani w dziennikach. Zapamiętujemy tylko anonimowe liczniki (np. ile było wyników).</li>
        <li>Stan wyszukiwania żyje w pamięci otwartej karty i znika po jej odświeżeniu lub zamknięciu.</li>
        <li>Dyktowanie głosowe obsługuje Twoja przeglądarka; nagranie nie trafia na nasz serwer. Producent przeglądarki może przetwarzać mowę we własnej usłudze.</li>
        <li>Prosimy: nie podawaj nazwisk, numerów dokumentów ani danych osób trzecich.</li>
      </ul>
      <h2>Rezerwacja</h2>
      <p>Do rezerwacji potrzebujemy imienia i adresu e-mail. Otrzymuje je wyłącznie wybrany specjalista, razem z opcjonalną notatką. Partnerom ani reklamodawcom nie przekazujemy szczegółów wizyt.</p>
      <h2>Pliki cookie i pomiar</h2>
      <p>Używamy jednego technicznego identyfikatora sesji oraz własnych, zanonimizowanych zdarzeń produktowych. Domyślnie nie instalujemy pikseli reklamowych.</p>
      <h2>Sztuczna inteligencja</h2>
      <p>Dopasowanie działa lokalnie na regułach i indeksie profili. Zewnętrzny model językowy jest opcjonalny i domyślnie wyłączony; jeśli zostanie włączony, zapytania nie są utrwalane.</p>
      <h2>Twoje prawa</h2>
      <p>Sekcja do uzupełnienia przez administratora danych przed uruchomieniem: dane administratora, podstawy prawne, okresy przechowywania, prawa osób, których dane dotyczą, kontakt.</p>
    </Prose>
  );
}
