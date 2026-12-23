import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { brand } from "@/config";

export const metadata: Metadata = { title: "Warunki korzystania", robots: { index: false } };

export default function Page() {
  return (
    <Prose title="Warunki korzystania" draft lead={`Najważniejsze zasady korzystania z ${brand.name} — szkic do weryfikacji.`}>
      <h2>Czym jest serwis</h2>
      <p>{brand.name} pomaga znaleźć specjalistę i zarezerwować termin. Nie udzielamy porad prawnych, podatkowych ani medycznych i nie jesteśmy stroną umowy między klientem a specjalistą.</p>
      <h2>Rezerwacje</h2>
      <ul>
        <li>Rezerwacja jest potwierdzana od razu, jeśli termin jest wolny w chwili zapisu.</li>
        <li>Płatność odbywa się bezpośrednio u specjalisty, na zasadach podanych w jego profilu.</li>
        <li>Termin można zmienić lub odwołać przez link z wiadomości potwierdzającej, do chwili rozpoczęcia spotkania.</li>
      </ul>
      <h2>Profile specjalistów</h2>
      <ul>
        <li>Informacje w profilach są deklaracjami specjalistów, chyba że oznaczono je jako zweryfikowane — wtedy weryfikacja dotyczy tylko wskazanego zakresu.</li>
        <li>Profil podstawowy jest bezpłatny. Płatny plan nie wpływa na kolejność wyników.</li>
        <li>Nie gwarantujemy liczby zapytań ani pozycji w wyszukiwarkach i asystentach AI.</li>
      </ul>
      <h2>Opinie</h2>
      <p>Opinię może wystawić osoba po odbytym spotkaniu. Opinie naruszające zasady można zgłosić do moderacji.</p>
      <h2>Do uzupełnienia</h2>
      <p>Dane usługodawcy, reklamacje, odpowiedzialność, prawo właściwe — przed uruchomieniem publicznym.</p>
    </Prose>
  );
}
