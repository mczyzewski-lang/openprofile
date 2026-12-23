import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "Pomoc i kontakt" };

export default function Page() {
  return (
    <Prose title="Pomoc i kontakt" lead="Krótkie odpowiedzi na najczęstsze pytania.">
      <h2>Jak znaleźć specjalistę?</h2>
      <p>Na <Link href="/">stronie głównej</Link> opisz sytuację własnymi słowami albo podyktuj ją głosowo. Nie musisz nic zaznaczać — miejsce, termin i budżet rozpoznamy z opisu, a potem możesz je poprawić nad wynikami.</p>
      <h2>Jak zmienić lub odwołać termin?</h2>
      <p>Otwórz link z wiadomości potwierdzającej. Link działa do chwili rozpoczęcia spotkania.</p>
      <h2>Czy rezerwacja jest płatna?</h2>
      <p>Nie pobieramy opłat od klientów. Za usługę płacisz bezpośrednio specjaliście.</p>
      <h2>Widzę błąd w profilu</h2>
      <p>Użyj odnośnika „Zgłoś błąd w profilu” na dole profilu. Zgłoszenia sprawdza zespół serwisu.</p>
      <h2>Jestem specjalistą</h2>
      <p>Zobacz <Link href="/dla-profesjonalistow">informacje dla profesjonalistów</Link> lub od razu <Link href="/dolacz">dodaj bezpłatny profil</Link>.</p>
      <h2>Kontakt</h2>
      <p>Adres kontaktowy zostanie podany przed publicznym uruchomieniem serwisu. W wersji demonstracyjnej wiadomości nie są wysyłane.</p>
    </Prose>
  );
}
