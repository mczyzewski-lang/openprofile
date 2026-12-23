import type { Metadata } from "next";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "Zasady rankingu", description: "Jak ustalamy kolejność wyników i dlaczego płatny plan nie ma na nią wpływu." };

export default function Page() {
  return (
    <Prose title="Zasady rankingu" lead="Kolejność wyników wynika z Twojego opisu i z tego, co specjaliści potwierdzili w profilach. Nie można jej kupić.">
      <h2>Najpierw warunki konieczne</h2>
      <p>Z opisu wyodrębniamy warunki konieczne i mile widziane. Możesz je poprawić nad wynikami. Na liście pokazujemy wyłącznie osoby, które potwierdzają <strong>wszystkie</strong> warunki konieczne. Brak informacji w profilu traktujemy jak niespełnienie warunku koniecznego — nie zgadujemy.</p>
      <h2>Co wpływa na kolejność</h2>
      <table><thead><tr><th>Składnik</th><th>Waga</th><th>Co oznacza</th></tr></thead><tbody>
        <tr><td>Zgodność ze sprawą</td><td>40%</td><td>Na ile zakres profilu odpowiada opisanej sytuacji.</td></tr>
        <tr><td>Potwierdzone doświadczenie</td><td>25%</td><td>Fakty w profilu dotyczące Twoich warunków; zweryfikowane liczą się mocniej niż deklaracje.</td></tr>
        <tr><td>Twoje preferencje</td><td>20%</td><td>Warunki „mile widziane”, np. stała współpraca z innym specjalistą.</td></tr>
        <tr><td>Dostępność</td><td>10%</td><td>Jak szybko jest wolny termin spełniający Twoje warunki.</td></tr>
        <tr><td>Opinie</td><td>5%</td><td>Średnia ocen po odbytych spotkaniach, wygładzona tak, by jedna opinia nie dawała przewagi.</td></tr>
      </tbody></table>
      <p>Gdy jakiegoś składnika nie da się policzyć (np. nie podano preferencji), pozostałe wagi są proporcjonalnie przeliczane.</p>
      <h2>Czego nie robimy</h2>
      <ul>
        <li>Nie pokazujemy procentów dopasowania ani „gwarancji”. Zamiast liczby widzisz powody i braki („Do potwierdzenia”).</li>
        <li>Plan Pro nie zmienia pozycji, nie dodaje wyróżnień i nie usuwa braków z wyników.</li>
        <li>Treść opinii nie jest używana do dopasowania — liczy się wyłącznie ocena.</li>
        <li>Nie rozszerzamy warunków bez Twojej zgody. Gdy nikt nie spełnia wymagań, proponujemy konkretne zmiany z liczbą osób, które wtedy zobaczysz.</li>
      </ul>
      <h2>Skąd pochodzą informacje</h2>
      <p>Każdy powód w wynikach ma oznaczone źródło: deklaracja specjalisty, weryfikacja uprawnień, opinia po spotkaniu, kalendarz lub cennik. Weryfikujemy wyłącznie wskazany zakres, np. wpis na listę zawodową.</p>
      <h2>Sortowanie</h2>
      <p>Możesz zmienić sortowanie na „Najbliższy termin” lub „Cena rosnąco”. Warunki konieczne obowiązują w każdym sortowaniu.</p>
    </Prose>
  );
}
