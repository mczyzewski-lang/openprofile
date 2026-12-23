import { DateTime } from "luxon";
import { afterEach, describe, expect, it } from "vitest";
import { now, setNow } from "../../src/lib/clock";
import { interpretQuery, windowRange } from "../../src/domain/search/interpret";

const TZ = "Europe/Warsaw";
const local = (d: Date) => DateTime.fromJSDate(d, { zone: TZ }).toFormat("yyyy-MM-dd HH:mm:ss.SSS");
const at = (iso: string) => DateTime.fromISO(iso, { zone: TZ }).toJSDate();

afterEach(() => setNow(null));

describe("kontrolowany zegar", () => {
  it("setNow ustawia i zdejmuje nadpisanie; zwracana data jest kopią", () => {
    setNow("2026-06-08T06:00:00.000Z");
    const a = now();
    expect(a.toISOString()).toBe("2026-06-08T06:00:00.000Z");
    a.setFullYear(2000);
    expect(now().toISOString()).toBe("2026-06-08T06:00:00.000Z");
    setNow(null);
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(5000);
  });
});

describe("windowRange: „w tym tygodniu” (poniedziałek–niedziela, strefa użytkownika)", () => {
  it("poniedziałek rano → od teraz do końca niedzieli", () => {
    setNow(at("2026-06-08T08:00:00"));
    const r = windowRange({ kind: "this_week" }, now(), TZ);
    expect(r.from.getTime()).toBe(now().getTime());
    expect(local(r.to)).toBe("2026-06-14 23:59:59.999");
  });

  it("niedziela wieczorem → okno kończy się tego samego dnia, nie w następnym tygodniu", () => {
    setNow(at("2026-06-14T21:30:00"));
    const r = windowRange({ kind: "this_week" }, now(), TZ);
    expect(local(r.from)).toBe("2026-06-14 21:30:00.000");
    expect(local(r.to)).toBe("2026-06-14 23:59:59.999");
    expect(r.to.getTime() - r.from.getTime()).toBeLessThan(3 * 3_600_000);
  });

  it("niedziela 23:30 UTC to w Warszawie już poniedziałek — liczy się strefa użytkownika", () => {
    const n = new Date("2026-06-14T23:30:00.000Z");
    expect(local(windowRange({ kind: "this_week" }, n, TZ).to)).toBe("2026-06-21 23:59:59.999");
    expect(windowRange({ kind: "this_week" }, n, "UTC").to.toISOString()).toBe("2026-06-14T23:59:59.999Z");
  });

  it("tydzień ze zmianą czasu kończy się o lokalnej północy", () => {
    const r = windowRange({ kind: "this_week" }, at("2026-10-19T08:00:00"), TZ);
    expect(local(r.to)).toBe("2026-10-25 23:59:59.999");
    expect(r.to.toISOString()).toBe("2026-10-25T22:59:59.999Z");
  });
});

describe("windowRange: pozostałe okna", () => {
  const monday = at("2026-06-08T08:00:00");
  const sunday = at("2026-06-14T21:30:00");

  it("dzisiaj", () => {
    expect(local(windowRange({ kind: "today" }, sunday, TZ).to)).toBe("2026-06-14 23:59:59.999");
  });

  it("jutro obejmuje cały następny dzień", () => {
    const r = windowRange({ kind: "tomorrow" }, sunday, TZ);
    expect(local(r.from)).toBe("2026-06-15 00:00:00.000");
    expect(local(r.to)).toBe("2026-06-15 23:59:59.999");
  });

  it("przyszły tydzień: od poniedziałku do niedzieli, także liczony z niedzieli", () => {
    for (const n of [monday, sunday]) {
      const r = windowRange({ kind: "next_week" }, n, TZ);
      expect(local(r.from)).toBe("2026-06-15 00:00:00.000");
      expect(local(r.to)).toBe("2026-06-21 23:59:59.999");
    }
  });

  it("w ciągu N dni", () => {
    const r = windowRange({ kind: "days", days: 14 }, monday, TZ);
    expect(r.from.getTime()).toBe(monday.getTime());
    expect(local(r.to)).toBe("2026-06-22 23:59:59.999");
  });
});

describe("interpretacja zwrotów o terminie", () => {
  it.each([
    ["najlepiej jeszcze w tym tygodniu", { kind: "this_week" }, "prefer"],
    ["adwokat w tym tygodniu", { kind: "this_week" }, "must"],
    ["adwokat do końca tygodnia", { kind: "this_week" }, "must"],
    ["adwokat w przyszłym tygodniu", { kind: "next_week" }, "must"],
    ["adwokat jutro", { kind: "tomorrow" }, "must"],
    ["adwokat w ciągu 10 dni", { kind: "days", days: 10 }, "must"],
  ] as const)("%s", (q, window, strength) => {
    const when = interpretQuery(q).criteria.find((c) => c.type === "when");
    expect(when).toMatchObject({ window, strength });
  });
});
