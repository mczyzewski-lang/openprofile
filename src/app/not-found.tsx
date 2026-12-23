import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="tresc" className="container-page py-20 text-center">
        <p className="eyebrow">Błąd 404</p>
        <h1 className="mt-3 text-[34px] font-extrabold">Nie ma takiej strony</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">Profil mógł zostać wycofany albo adres zawiera literówkę.</p>
        <div className="mt-7 flex justify-center gap-3"><Link href="/" className="btn btn-primary">Znajdź eksperta</Link><Link href="/#branze" className="btn btn-secondary">Specjalizacje</Link></div>
      </main>
      <Footer />
    </>
  );
}
