import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SearchView } from "./SearchView";

export const metadata: Metadata = { title: "Wyniki wyszukiwania", robots: { index: false, follow: false } };

export default function SearchPage() {
  return (
    <>
      <Header />
      <main id="tresc" className="container-page pb-10 pt-6 md:pt-10"><SearchView /></main>
      <Footer />
    </>
  );
}
