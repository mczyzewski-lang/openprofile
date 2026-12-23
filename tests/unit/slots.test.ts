import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import { type AvailabilityData, SLOT_STEP_MIN, computeSlots, parseSlotId, slotId } from "../../src/domain/availability/slots";

const TZ = "Europe/Warsaw";
const at = (iso: string) => DateTime.fromISO(iso, { zone: TZ }).toJSDate();
const hm = (d: Date) => DateTime.fromJSDate(d, { zone: TZ }).toFormat("HH:mm");
const dayHm = (d: Date) => DateTime.fromJSDate(d, { zone: TZ }).toFormat("yyyy-MM-dd HH:mm");

const data = (over: Partial<AvailabilityData> = {}): AvailabilityData => ({
  timezone: TZ, bufferBeforeMin: 0, bufferAfterMin: 0, minNoticeHours: 0, horizonDays: 60, offersOnline: true, offersInPerson: true,
  rules: [], exceptions: [], busy: [], ...over,
});
const svc = (durationMin = 60, mode: "online" | "in_person" | "both" = "both") => ({ durationMin, mode });

// Poniedziałek 8 czerwca 2026, 06:00 czasu warszawskiego.
const NOW = at("2026-06-08T06:00:00");
const week = { from: NOW, to: at("2026-06-15T00:00:00"), now: NOW };

describe("computeSlots: reguły tygodniowe", () => {
  it("generuje terminy co 30 minut, mieszczące się w całości w oknie", () => {
    const slots = computeSlots(data({ rules: [{ weekday: 1, startMin: 9 * 60, endMin: 12 * 60, mode: "both" }] }), svc(60), week);
    expect(SLOT_STEP_MIN).toBe(30);
    expect(slots.map((s) => dayHm(s.start))).toEqual(["2026-06-08 09:00", "2026-06-08 09:30", "2026-06-08 10:00", "2026-06-08 10:30", "2026-06-08 11:00"]);
    for (const s of slots) expect(s.end.getTime() - s.start.getTime()).toBe(60 * 60_000);
    expect(hm(slots[slots.length - 1].end)).toBe("12:00");
  });

  it("usługa dłuższa niż okno nie daje terminów", () => {
    expect(computeSlots(data({ rules: [{ weekday: 1, startMin: 9 * 60, endMin: 9 * 60 + 45, mode: "both" }] }), svc(60), week)).toEqual([]);
  });

  it("stosuje regułę tylko w jej dniu tygodnia, wynik jest posortowany", () => {
    const slots = computeSlots(data({ rules: [{ weekday: 5, startMin: 10 * 60, endMin: 11 * 60, mode: "both" }, { weekday: 3, startMin: 14 * 60, endMin: 15 * 60, mode: "both" }] }), svc(60), week);
    expect(slots.map((s) => dayHm(s.start))).toEqual(["2026-06-10 14:00", "2026-06-12 10:00"]);
  });

  it("nakładające się okna nie dublują terminu, a tryby się sumują", () => {
    const slots = computeSlots(data({ rules: [
      { weekday: 1, startMin: 9 * 60, endMin: 10 * 60, mode: "online" },
      { weekday: 1, startMin: 9 * 60, endMin: 10 * 60, mode: "in_person" },
    ] }), svc(60), week);
    expect(slots).toHaveLength(1);
    expect([...slots[0].modes].sort()).toEqual(["in_person", "online"]);
  });

  it("tryb: filtr trybu, tryb usługi i formy spotkań eksperta zawężają wynik", () => {
    const d = data({ rules: [{ weekday: 1, startMin: 9 * 60, endMin: 10 * 60, mode: "online" }, { weekday: 2, startMin: 9 * 60, endMin: 10 * 60, mode: "both" }] });
    expect(computeSlots(d, svc(60), { ...week, mode: "in_person" }).map((s) => dayHm(s.start))).toEqual(["2026-06-09 09:00"]);
    expect(computeSlots(d, svc(60, "in_person"), week).map((s) => s.modes)).toEqual([["in_person"]]);
    expect(computeSlots({ ...d, offersInPerson: false }, svc(60, "in_person"), week)).toEqual([]);
    expect(computeSlots({ ...d, offersInPerson: false }, svc(60), week).every((s) => s.modes.join() === "online")).toBe(true);
  });

  it("limit obcina listę od początku", () => {
    const slots = computeSlots(data({ rules: [{ weekday: 1, startMin: 9 * 60, endMin: 17 * 60, mode: "both" }] }), svc(30), { ...week, limit: 3 });
    expect(slots.map((s) => hm(s.start))).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("zakres from/to i horyzont ograniczają wynik", () => {
    const d = data({ rules: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 10 * 60, mode: "both" as const })) });
    expect(computeSlots(d, svc(60), { from: at("2026-06-10T00:00:00"), to: at("2026-06-11T23:00:00"), now: NOW }).map((s) => dayHm(s.start))).toEqual(["2026-06-10 09:00", "2026-06-11 09:00"]);
    expect(computeSlots({ ...d, horizonDays: 2 }, svc(60), week).map((s) => dayHm(s.start))).toEqual(["2026-06-08 09:00", "2026-06-09 09:00"]);
    expect(computeSlots(d, svc(60), { from: NOW, to: NOW, now: NOW })).toEqual([]);
  });
});

describe("computeSlots: wyjątki", () => {
  const rules = [{ weekday: 1, startMin: 9 * 60, endMin: 11 * 60, mode: "both" as const }, { weekday: 2, startMin: 9 * 60, endMin: 11 * 60, mode: "both" as const }];

  it("dzień zamknięty usuwa terminy z reguły", () => {
    const slots = computeSlots(data({ rules, exceptions: [{ day: "2026-06-08", closed: true, startMin: null, endMin: null, mode: "both" }] }), svc(60), week);
    expect(slots.map((s) => dayHm(s.start))).toEqual(["2026-06-09 09:00", "2026-06-09 09:30", "2026-06-09 10:00"]);
  });

  it("wyjątek z godzinami zastępuje regułę tego dnia", () => {
    const slots = computeSlots(data({ rules, exceptions: [{ day: "2026-06-08", closed: false, startMin: 15 * 60, endMin: 16 * 60, mode: "online" }] }), svc(60), { ...week, to: at("2026-06-08T23:59:00") });
    expect(slots.map((s) => dayHm(s.start))).toEqual(["2026-06-08 15:00"]);
    expect(slots[0].modes).toEqual(["online"]);
  });

  it("wyjątek dodaje godziny w dniu bez reguły", () => {
    const slots = computeSlots(data({ rules, exceptions: [{ day: "2026-06-13", closed: false, startMin: 10 * 60, endMin: 11 * 60, mode: "both" }] }), svc(60), { ...week, from: at("2026-06-13T00:00:00") });
    expect(slots.map((s) => dayHm(s.start))).toEqual(["2026-06-13 10:00"]);
  });
});

describe("computeSlots: zajętość i bufory", () => {
  const rules = [{ weekday: 1, startMin: 9 * 60, endMin: 13 * 60, mode: "both" as const }];
  const busy = (a: string, b: string, padded = false) => ({ start: at(a).getTime(), end: at(b).getTime(), padded });

  it("zajęty przedział usuwa wszystkie nakładające się terminy; stykające się zostają", () => {
    const slots = computeSlots(data({ rules, busy: [busy("2026-06-08T10:00:00", "2026-06-08T11:00:00")] }), svc(60), week);
    expect(slots.map((s) => hm(s.start))).toEqual(["09:00", "11:00", "11:30", "12:00"]);
  });

  it("częściowe nałożenie (15 minut) też blokuje termin", () => {
    const slots = computeSlots(data({ rules, busy: [busy("2026-06-08T09:45:00", "2026-06-08T10:00:00")] }), svc(60), week);
    expect(slots.map((s) => hm(s.start))).toEqual(["10:00", "10:30", "11:00", "11:30", "12:00"]);
  });

  it("bufor po spotkaniu odsuwa terminy przed zajętością, bufor przed — terminy po niej", () => {
    const b = [busy("2026-06-08T11:00:00", "2026-06-08T11:30:00")];
    expect(computeSlots(data({ rules, busy: b, bufferAfterMin: 30 }), svc(60), week).map((s) => hm(s.start))).toEqual(["09:00", "09:30", "11:30", "12:00"]);
    expect(computeSlots(data({ rules, busy: b, bufferBeforeMin: 30 }), svc(60), week).map((s) => hm(s.start))).toEqual(["09:00", "09:30", "10:00", "12:00"]);
  });

  it("blok rezerwacji z buforem (padded) blokuje tak samo jak zajętość z kalendarza", () => {
    const slots = computeSlots(data({ rules, busy: [busy("2026-06-08T10:00:00", "2026-06-08T11:10:00", true)] }), svc(60), week);
    expect(slots.map((s) => hm(s.start))).toEqual(["09:00", "11:30", "12:00"]);
  });

  it("zajętość innego dnia nie ma wpływu", () => {
    const slots = computeSlots(data({ rules, busy: [busy("2026-06-09T09:00:00", "2026-06-09T13:00:00")] }), svc(60), week);
    expect(slots).toHaveLength(7);
  });
});

describe("computeSlots: minimalne wyprzedzenie", () => {
  const rules = [{ weekday: 1, startMin: 9 * 60, endMin: 12 * 60, mode: "both" as const }];

  it("pomija terminy wcześniejsze niż teraz + wyprzedzenie", () => {
    const now = at("2026-06-08T08:15:00");
    const slots = computeSlots(data({ rules, minNoticeHours: 2 }), svc(60), { ...week, from: now, now });
    expect(slots.map((s) => hm(s.start))).toEqual(["10:30", "11:00"]);
  });

  it("termin dokładnie na granicy wyprzedzenia jest dostępny", () => {
    const now = at("2026-06-08T08:00:00");
    expect(computeSlots(data({ rules, minNoticeHours: 2 }), svc(60), { ...week, from: now, now }).map((s) => hm(s.start))[0]).toBe("10:00");
  });

  it("nie zwraca terminów z przeszłości nawet bez wyprzedzenia", () => {
    const now = at("2026-06-08T10:10:00");
    const slots = computeSlots(data({ rules }), svc(60), { from: at("2026-06-08T00:00:00"), to: week.to, now });
    expect(slots.map((s) => hm(s.start))).toEqual(["10:30", "11:00"]);
  });

  it("wyprzedzenie 24 h przenosi pierwszy termin na kolejny tydzień", () => {
    const now = at("2026-06-08T08:00:00");
    const slots = computeSlots(data({ rules, minNoticeHours: 24 }), svc(60), { from: now, to: at("2026-06-16T00:00:00"), now });
    expect(dayHm(slots[0].start)).toBe("2026-06-15 09:00");
  });
});

describe("computeSlots: zmiana czasu w Europe/Warsaw", () => {
  it("ostatnia niedziela marca: godziny 02:00–02:59 nie istnieją i są pomijane", () => {
    const now = at("2026-03-27T12:00:00");
    const slots = computeSlots(data({ rules: [{ weekday: 7, startMin: 60, endMin: 5 * 60, mode: "both" }] }), svc(30), { from: now, to: at("2026-03-30T00:00:00"), now });
    expect(slots.map((s) => hm(s.start))).toEqual(["01:00", "01:30", "03:00", "03:30", "04:00", "04:30"]);
    expect(slots[0].start.toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(slots[2].start.toISOString()).toBe("2026-03-29T01:00:00.000Z");
    expect(new Set(slots.map((s) => s.start.getTime())).size).toBe(slots.length);
  });

  it("marzec: ta sama godzina lokalna przed i po zmianie ma inny czas UTC", () => {
    const now = at("2026-03-27T12:00:00");
    const rules = [6, 7, 1].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 10 * 60, mode: "both" as const }));
    const slots = computeSlots(data({ rules }), svc(60), { from: now, to: at("2026-03-31T00:00:00"), now });
    expect(slots.map((s) => s.start.toISOString())).toEqual(["2026-03-28T08:00:00.000Z", "2026-03-29T07:00:00.000Z", "2026-03-30T07:00:00.000Z"]);
    expect(slots.map((s) => hm(s.start))).toEqual(["09:00", "09:00", "09:00"]);
  });

  it("ostatnia niedziela października: powtórzona godzina nie daje zdublowanych ani nakładających się terminów", () => {
    const now = at("2026-10-23T12:00:00");
    const slots = computeSlots(data({ rules: [{ weekday: 7, startMin: 60, endMin: 4 * 60, mode: "both" }] }), svc(30), { from: now, to: at("2026-10-26T00:00:00"), now });
    expect(slots.map((s) => hm(s.start))).toEqual(["01:00", "01:30", "02:00", "02:30", "03:00", "03:30"]);
    const starts = slots.map((s) => s.start.getTime());
    expect(new Set(starts).size).toBe(starts.length);
    for (let i = 1; i < slots.length; i++) expect(slots[i].start.getTime()).toBeGreaterThanOrEqual(slots[i - 1].end.getTime());
    for (const s of slots) expect(s.end.getTime() - s.start.getTime()).toBe(30 * 60_000);
    expect(slots[5].start.toISOString()).toBe("2026-10-25T02:30:00.000Z");
  });

  it("październik: 09:00 w niedzielę to już czas zimowy (UTC+1)", () => {
    const now = at("2026-10-23T12:00:00");
    const rules = [6, 7].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 10 * 60, mode: "both" as const }));
    const slots = computeSlots(data({ rules }), svc(60), { from: now, to: at("2026-10-26T00:00:00"), now });
    expect(slots.map((s) => s.start.toISOString())).toEqual(["2026-10-24T07:00:00.000Z", "2026-10-25T08:00:00.000Z"]);
  });

  it("strefa eksperta inna niż klienta: reguły liczone w strefie eksperta", () => {
    const now = new Date("2026-06-08T00:00:00.000Z");
    const slots = computeSlots(data({ timezone: "America/New_York", rules: [{ weekday: 1, startMin: 9 * 60, endMin: 10 * 60, mode: "both" }] }), svc(60), { from: now, to: new Date("2026-06-09T12:00:00.000Z"), now });
    expect(slots.map((s) => s.start.toISOString())).toEqual(["2026-06-08T13:00:00.000Z"]);
  });
});

describe("slotId / parseSlotId", () => {
  it("round trip z dokładnością do sekundy", () => {
    const d = new Date("2026-06-08T07:30:00.000Z");
    expect(slotId(d)).toBe("t1780903800");
    expect(parseSlotId(slotId(d))?.getTime()).toBe(d.getTime());
    const slots = computeSlots(data({ rules: [{ weekday: 1, startMin: 9 * 60, endMin: 12 * 60, mode: "both" }] }), svc(30), week);
    for (const s of slots) expect(parseSlotId(slotId(s.start))?.toISOString()).toBe(s.start.toISOString());
  });

  it("odrzuca niepoprawne identyfikatory", () => {
    for (const bad of ["", "t", "t12", "1780903800", "t1780903800x", "x1780903800", "t-1780903800", "t178090380000", "t17809038.0", " t1780903800"]) {
      expect(parseSlotId(bad), bad).toBeNull();
    }
  });
});
