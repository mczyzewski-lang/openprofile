import { NextResponse } from "next/server";
import { isShowcase } from "@/config";
import { hasVector, q1 } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Stan instalacji — bez sekretów i danych osobowych. Pomaga ustalić, czego brakuje po wdrożeniu. */
export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: false, problem: "Brak zmiennej DATABASE_URL — dodaj bazę PostgreSQL i podłącz ją do usługi." }, { status: 503 });
  try {
    await q1(`SELECT 1`);
  } catch {
    return NextResponse.json({ ok: false, problem: "Nie można połączyć się z bazą wskazaną w DATABASE_URL." }, { status: 503 });
  }
  try {
    const r = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM experts WHERE status = 'published'`);
    return NextResponse.json({ ok: true, profiles: r?.n ?? 0, vectorSearch: await hasVector(), showcaseData: isShowcase() });
  } catch {
    return NextResponse.json({ ok: false, problem: "Baza jest pusta — migracje nie zostały wykonane. Uruchom ponownie wdrożenie i sprawdź log startu." }, { status: 503 });
  }
}
