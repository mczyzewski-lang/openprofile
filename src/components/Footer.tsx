import Link from "next/link";
import { isDemoMode } from "@/config";
import { CATEGORIES } from "@/domain/search/lexicon";
import { m } from "@/i18n";
import { Logo } from "./Logo";

export function Footer() {
  const f = m.footer;
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.2fr_2fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted">{m.home.sub}</p>
        </div>
        <nav aria-label={f.categories}>
          <h2 className="text-sm font-bold">{f.categories}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-muted">
            {CATEGORIES.filter((c) => c.main).map((c) => (
              <li key={c.key}><Link className="hover:text-ink hover:underline" href={`/specjalisci/${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label={f.help}>
          <h2 className="text-sm font-bold">{f.help}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link className="hover:text-ink hover:underline" href="/pomoc">{f.links.helpCenter}</Link></li>
            <li><Link className="hover:text-ink hover:underline" href="/zasady-rankingu">{f.links.ranking}</Link></li>
            <li><Link className="hover:text-ink hover:underline" href="/dla-profesjonalistow">{f.links.pros}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.company}>
          <h2 className="text-sm font-bold">{f.company}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link className="hover:text-ink hover:underline" href="/prywatnosc">{f.links.privacy}</Link></li>
            <li><Link className="hover:text-ink hover:underline" href="/warunki">{f.links.terms}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-1 py-5 text-[13px] text-faint md:flex-row md:justify-between">
          <span>© {new Date().getFullYear()} Open Profile. {f.legalNote}</span>
          {isDemoMode() && <span>{f.demoNote}</span>}
        </div>
      </div>
    </footer>
  );
}
