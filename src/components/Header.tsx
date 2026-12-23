import Link from "next/link";
import { isDemoMode } from "@/config";
import { m } from "@/i18n";
import { currentUser } from "@/server/auth";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";

export async function Header({ minimal = false }: { minimal?: boolean }) {
  const demo = isDemoMode();
  const user = minimal ? null : await currentUser().catch(() => null);
  const cta = user ? { href: "/panel", label: m.nav.panel } : { href: "/dolacz", label: m.nav.add };
  const links = [
    { href: "/#szukaj", label: m.nav.find },
    { href: "/dla-profesjonalistow", label: m.nav.pros },
    ...(demo ? [{ href: "/ads", label: m.nav.ads }, { href: "/brand", label: m.nav.brand }] : []),
    ...(user ? [] : [{ href: "/logowanie", label: m.nav.login }]),
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/90 backdrop-blur">
      <a href="#tresc" className="sr-only-focusable btn btn-primary absolute left-4 top-3 z-50">{m.nav.skip}</a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {!minimal && <MobileMenu links={[...links, cta]} />}
          <Link href="/" aria-label="Profile-ON — strona główna" className="rounded-md py-2"><Logo intro /></Link>
        </div>
        {minimal ? (
          <Link href="/#szukaj" className="text-sm font-semibold text-muted hover:text-ink">{m.nav.find}</Link>
        ) : (
          <nav aria-label="Główna" className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full px-3.5 py-2.5 text-[15px] font-semibold text-ink/80 hover:bg-soft hover:text-ink">{l.label}</Link>
            ))}
            <Link href={cta.href} className="btn btn-secondary ml-2 !min-h-10 !px-4 text-[14.5px]">{cta.label}</Link>
          </nav>
        )}
      </div>
    </header>
  );
}
