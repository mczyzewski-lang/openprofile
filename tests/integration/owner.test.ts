import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type Actor, OwnerError, RESERVED_SLUGS, addFact, getOwnExpert, isValidSlug, publish, publishChecklist, saveService, setVisibility, setWeeklyRules,
  signup, simulateVerification, suggestSlug, updateProfile, verifyEmailToken, withdraw,
} from "../../src/domain/profiles/owner";
import { getPublicProfile } from "../../src/domain/profiles/public";
import { searchExperts } from "../../src/domain/search/service";
import { closePool, pool } from "../../src/lib/db";
import { MAIN_QUERY, cleanupTestData, testEmail, uniq } from "./helpers";

const NOW = new Date();
const find = async (channel: "web" | "mcp") => (await searchExperts({ query: MAIN_QUERY, channel, limit: 20, now: NOW, internal: true })).results.map((r) => r.slug);
const ownerError = async (p: Promise<unknown>): Promise<OwnerError> => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(OwnerError);
    return e as OwnerError;
  }
  throw new Error("Oczekiwano OwnerError, a operacja się powiodła");
};

/** Sufiks z samych liter — slug powstaje z imienia i nazwiska. */
const tag = uniq().replace(/[0-9]/g, (d) => "abcdefghij"[Number(d)]);
const emailA = testEmail("owner-a");
const emailB = testEmail("owner-b");
let a: Actor & { expertId: string };
let b: Actor & { expertId: string };
let slugA: string;
let serviceA: string;

const SERVICE = { name: "Konsultacja testowa", description: "Opis", durationMin: 60, pricePLN: 400, mode: "both", bookable: true, isConsultation: true };

beforeAll(async () => {
  await cleanupTestData();
  const ra = await signup({ email: emailA, password: "haslo-testowe-1", name: `Zenon Testowy${tag}`, utm: { source: "meta", content: "A01" } });
  const rb = await signup({ email: emailB, password: "haslo-testowe-2", name: `Beata Obca${tag}` });
  a = { userId: ra.userId, expertId: ra.expertId };
  b = { userId: rb.userId, expertId: rb.expertId };
});

afterAll(async () => {
  await cleanupTestData();
  await closePool();
});

describe("rejestracja i szkic", () => {
  it("signup tworzy konto i profil w stanie szkicu z wolnym adresem", async () => {
    const own = await getOwnExpert(a);
    expect(own).not.toBeNull();
    expect(own!.status).toBe("draft");
    expect(own!.firstName).toBe("Zenon");
    expect(own!.emailVerified).toBe(false);
    expect(own!.mcpEnabled).toBe(false);
    expect(own!.contactEmail).toBe(emailA);
    slugA = own!.slug;
    expect(slugA).toBe(`zenon-testowy${tag}`);
    expect(isValidSlug(slugA)).toBe(true);
  });

  it("hasło nie jest przechowywane jawnie", async () => {
    const u = await pool().query<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = $1`, [a.userId]);
    expect(u.rows[0].password_hash).not.toContain("haslo-testowe-1");
    expect(u.rows[0].password_hash.length).toBeGreaterThan(30);
  });

  it("odrzuca duplikat adresu, słabe hasło i zły e-mail", async () => {
    expect((await ownerError(signup({ email: emailA.toUpperCase(), password: "haslo-testowe-1", name: "Ktoś Inny" }))).code).toBe("conflict");
    expect((await ownerError(signup({ email: testEmail("x"), password: "krótkie", name: "Ktoś Inny" }))).code).toBe("invalid");
    expect((await ownerError(signup({ email: "bez-malpy", password: "haslo-testowe-1", name: "Ktoś Inny" }))).code).toBe("invalid");
  });

  it("uzupełniony szkic nadal nie jest widoczny w wyszukiwarce, MCP ani pod publicznym adresem", async () => {
    await updateProfile(a, a.expertId, {
      title: "adwokat", professionKey: "adwokat", headline: "Pomagam wspólnikom spółek z o.o. w sporach sądowych.", about: "Opis testowy.",
      city: "Poznań", offersOnline: true, offersInPerson: true, languages: ["pl"], yearsExperience: 9,
    });
    await addFact(a, a.expertId, { tag: "spory_wspolnikow", text: "Prowadzi spory między wspólnikami spółek z o.o." });
    await addFact(a, a.expertId, { tag: "sp_z_oo", text: "Obsługuje spółki z ograniczoną odpowiedzialnością." });
    await addFact(a, a.expertId, { tag: "reprezentacja_sadowa", text: "Reprezentuje klientów przed sądami gospodarczymi." });
    serviceA = await saveService(a, a.expertId, null, SERVICE);
    await setWeeklyRules(a, a.expertId, [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 17 * 60, mode: "both" })));

    expect(await find("web")).not.toContain(slugA);
    expect(await find("mcp")).not.toContain(slugA);
    expect(await getPublicProfile(slugA)).toBeNull();
    expect(await getPublicProfile(slugA, { preview: true })).not.toBeNull();
    const doc = await pool().query(`SELECT 1 FROM search_documents WHERE expert_id = $1`, [a.expertId]);
    expect(doc.rows).toHaveLength(0);
  });
});

describe("wymagania publikacji", () => {
  it("bez potwierdzonego e-maila i weryfikacji uprawnień publikacja jest zablokowana", async () => {
    const check = await publishChecklist(a);
    expect(check.ok).toBe(false);
    expect(check.missing.join(" ")).toMatch(/e-mail/);
    expect(check.missing.join(" ")).toMatch(/weryfikacji/);
    const e = await ownerError(publish(a, a.expertId));
    expect(e.code).toBe("blocked");
    expect(e.status).toBe(409);
    expect(e.details).toEqual(check.missing);
    expect((await getOwnExpert(a))!.status).toBe("draft");
  });

  it("pusty profil ma listę braków (zawód, tytuł, opis)", async () => {
    const check = await publishChecklist(b);
    expect(check.ok).toBe(false);
    expect(check.missing.length).toBeGreaterThanOrEqual(3);
    expect(check.missing.join(" ")).toMatch(/zawód/i);
    expect(check.warnings.length).toBeGreaterThan(0);
  });

  it("link z wiadomości potwierdza e-mail tylko raz", async () => {
    const mail = await pool().query<{ body_text: string }>(`SELECT body_text FROM email_outbox WHERE to_email = $1 AND kind = 'verify_email' ORDER BY id DESC LIMIT 1`, [emailA]);
    const token = /token=([A-Za-z0-9_-]+)/.exec(mail.rows[0].body_text)?.[1];
    expect(token).toBeTruthy();
    expect(await verifyEmailToken("zly-token-zly-token-zly-token")).toBe(false);
    expect(await verifyEmailToken(token!)).toBe(true);
    expect(await verifyEmailToken(token!)).toBe(false);
    const check = await publishChecklist(a);
    expect(check.missing.join(" ")).not.toMatch(/e-mail/);
    expect(check.ok).toBe(false);
  });

  it("po (symulowanej w demo) weryfikacji uprawnień lista braków jest pusta", async () => {
    await simulateVerification(a, a.expertId);
    const check = await publishChecklist(a);
    expect(check.missing).toEqual([]);
    expect(check.ok).toBe(true);
    const own = await getOwnExpert(a);
    expect(own!.verifications.some((v) => v.status === "verified" && v.simulated)).toBe(true);
  });
});

describe("publikacja → indeks → wyszukiwarka → wycofanie", () => {
  it("opublikowany profil pojawia się w wyszukiwarce (web); w MCP dopiero po włączeniu zgody", async () => {
    const r = await publish(a, a.expertId);
    expect(r.slug).toBe(slugA);
    expect(r.url).toMatch(new RegExp(`/${slugA}$`));
    expect(await find("web")).toContain(slugA);
    expect(await find("mcp")).not.toContain(slugA);
    expect(await getPublicProfile(slugA, { channel: "mcp" })).toBeNull();

    await setVisibility(a, a.expertId, { mcpEnabled: true });
    expect(await find("mcp")).toContain(slugA);
    expect((await getPublicProfile(slugA, { channel: "mcp" }))?.slug).toBe(slugA);

    await setVisibility(a, a.expertId, { mcpEnabled: false });
    expect(await find("mcp")).not.toContain(slugA);
    expect(await find("web")).toContain(slugA);
    await setVisibility(a, a.expertId, { mcpEnabled: true });
  });

  it("wynik dla nowego profilu ma uzasadnienia z zatwierdzonych faktów i terminy z ustawionych godzin", async () => {
    const out = await searchExperts({ query: MAIN_QUERY, limit: 20, now: NOW, internal: true });
    const me = out.results.find((x) => x.slug === slugA)!;
    expect(me.reasons.map((x) => x.text)).toContain("Prowadzi spory między wspólnikami spółek z o.o.");
    expect(me.service?.priceMinor).toBe(400_00);
    expect(me.hasAnySlot).toBe(true);
    expect(me.isNew).toBe(true);
    expect(me.verification.status).toBe("verified");
    // Nowy profil bez opinii nie wyprzedza osoby, która spełnia też preferencje.
    expect(out.results[0].slug).toBe("tomasz-wierzbicki");
  });

  it("profil publiczny nie zawiera danych prywatnych ani niezatwierdzonych faktów", async () => {
    await pool().query(`INSERT INTO evidence (public_id, expert_id, tag, status, kind, section, public_excerpt, source) VALUES ($1,$2,'spor_powyzej_1mln_pln','yes','declaration','experience','NIEZATWIERDZONY FAKT TESTOWY','Deklaracja w profilu')`,
      [`ev_test${tag}`.slice(0, 20), a.expertId]);
    await updateProfile(a, a.expertId, { contactPhone: "+48 111 222 333" });
    const json = JSON.stringify(await getPublicProfile(slugA));
    expect(json).not.toContain(emailA);
    expect(json).not.toContain("111 222 333");
    expect(json).not.toContain("NIEZATWIERDZONY FAKT TESTOWY");
    const out = await searchExperts({ query: MAIN_QUERY, limit: 20, now: NOW, internal: true });
    expect(out.results.find((x) => x.slug === slugA)!.criteria["tag:spor_powyzej_1mln_pln"]).not.toBe("yes");
    expect(JSON.stringify(out)).not.toContain("NIEZATWIERDZONY FAKT TESTOWY");
  });

  it("zmiana opublikowanego profilu jest od razu widoczna w wynikach (reindeksacja)", async () => {
    await saveService(a, a.expertId, serviceA, { ...SERVICE, pricePLN: 250 });
    const out = await searchExperts({ query: "adwokat Poznań do 260 zł", limit: 20, now: NOW, internal: true });
    expect(out.results.map((x) => x.slug)).toContain(slugA);
    const jobs = await pool().query<{ status: string }>(`SELECT status FROM index_jobs WHERE expert_id = $1`, [a.expertId]);
    expect(jobs.rows.length).toBeGreaterThan(0);
    expect(jobs.rows.every((j) => j.status === "done")).toBe(true);
  });

  it("wycofanie usuwa profil natychmiast z wyszukiwarki, MCP i publicznego adresu", async () => {
    await withdraw(a, a.expertId);
    expect(await find("web")).not.toContain(slugA);
    expect(await find("mcp")).not.toContain(slugA);
    expect(await getPublicProfile(slugA)).toBeNull();
    expect(await getPublicProfile(slugA, { channel: "mcp" })).toBeNull();
    const doc = await pool().query(`SELECT 1 FROM search_documents WHERE expert_id = $1`, [a.expertId]);
    expect(doc.rows).toHaveLength(0);
  });
});

describe("kontrola właściciela", () => {
  it("użytkownik B nie zmieni profilu, usług, faktów, godzin ani widoczności użytkownika A", async () => {
    const before = JSON.stringify(await getOwnExpert(a));
    const attempts: (() => Promise<unknown>)[] = [
      () => updateProfile(b, a.expertId, { headline: "Przejęty profil — treść napastnika." }),
      () => saveService(b, a.expertId, null, SERVICE),
      () => saveService(b, a.expertId, serviceA, { ...SERVICE, pricePLN: 1 }),
      () => addFact(b, a.expertId, { tag: "spor_powyzej_1mln_pln", text: "Fałszywy fakt dopisany przez obcego." }),
      () => setWeeklyRules(b, a.expertId, []),
      () => setVisibility(b, a.expertId, { mcpEnabled: false }),
      () => simulateVerification(b, a.expertId),
      () => publish(b, a.expertId),
      () => withdraw(b, a.expertId),
    ];
    for (const [i, p] of attempts.entries()) {
      const e = await ownerError(p());
      expect(e.code, `próba ${i}`).toBe("forbidden");
      expect(e.status).toBe(403);
    }
    expect(JSON.stringify(await getOwnExpert(a))).toBe(before);
  });

  it("B nie zmieni usługi A, podając własny profil i cudze ID usługi", async () => {
    const e = await ownerError(saveService(b, b.expertId, serviceA, { ...SERVICE, pricePLN: 1 }));
    expect(e.code).toBe("not_found");
    const svc = await pool().query<{ price_minor: number }>(`SELECT price_minor FROM services WHERE id = $1`, [serviceA]);
    expect(svc.rows[0].price_minor).toBe(250_00);
  });

  it("nieistniejący lub niepoprawny identyfikator profilu → not_found", async () => {
    expect((await ownerError(updateProfile(a, "00000000-0000-4000-8000-000000000000", { headline: "x" }))).code).toBe("not_found");
    expect((await ownerError(updateProfile(a, "nie-uuid", { headline: "x" }))).code).toBe("not_found");
  });

  it("getOwnExpert zwraca wyłącznie własny profil", async () => {
    expect((await getOwnExpert(b))!.id).toBe(b.expertId);
    expect((await getOwnExpert({ userId: "00000000-0000-4000-8000-000000000000" }))).toBeNull();
  });
});

describe("adresy profili (slugi)", () => {
  it("adresy systemowe są odrzucane", async () => {
    for (const s of RESERVED_SLUGS) expect(isValidSlug(s), s).toBe(false);
    for (const s of ["panel", "api", "szukaj", "ads", "dolacz", "admin", "rezerwacja", "mcp", "Panel", " API "]) {
      const e = await ownerError(updateProfile(b, b.expertId, { slug: s }));
      expect(e.code, s).toBe("invalid");
    }
    expect((await getOwnExpert(b))!.slug).toBe(`beata-obca${tag}`);
  });

  it("zajęty adres → konflikt z propozycją; niepoprawny → invalid; własny wolny → zapis", async () => {
    const taken = await ownerError(updateProfile(b, b.expertId, { slug: "tomasz-wierzbicki" }));
    expect(taken.code).toBe("conflict");
    expect(taken.message).toMatch(/tomasz-wierzbicki-2/);
    expect((await ownerError(updateProfile(b, b.expertId, { slug: "ab" }))).code).toBe("invalid");
    await updateProfile(b, b.expertId, { slug: `Beata Nowa ${tag}` });
    expect((await getOwnExpert(b))!.slug).toBe(`beata-nowa-${tag}`);
  });

  it("suggestSlug omija adresy systemowe i zajęte", async () => {
    expect(await suggestSlug("panel", null)).toBe("profil-panel");
    expect(await suggestSlug("Tomasz Wierzbicki", null)).toBe("tomasz-wierzbicki-2");
    expect(await suggestSlug("Żółć Gęślą", null)).toBe("zolc-gesla");
  });
});
