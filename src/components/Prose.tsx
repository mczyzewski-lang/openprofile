import { Footer } from "./Footer";
import { Header } from "./Header";

/** Układ stron tekstowych. `draft` oznacza treść roboczą wymagającą weryfikacji prawnej. */
export function Prose({ title, lead, draft = false, children }: { title: string; lead?: string; draft?: boolean; children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="tresc" className="container-page pb-20 pt-10 md:pt-14">
        <article className="mx-auto max-w-[720px]">
          {draft && <p className="mb-5 inline-flex rounded-full bg-warn-soft px-3 py-1 text-[13px] font-bold text-warn">Wersja robocza — wymaga weryfikacji prawnej przed wdrożeniem</p>}
          <h1 className="text-[34px] font-extrabold leading-tight tracking-tight md:text-[44px]">{title}</h1>
          {lead && <p className="mt-4 text-[18px] leading-relaxed text-muted">{lead}</p>}
          <div className="prose-op mt-8">{children}</div>
        </article>
      </main>
      <Footer />
    </>
  );
}
