import { brand } from "../../config";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function bookingIcs(b: { code: string; startsAt: Date; endsAt: Date; serviceName: string; expertName: string; place: string; url: string; createdAt: Date; cancelled?: boolean }): string {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${brand.name}//Rezerwacje//PL`, "CALSCALE:GREGORIAN",
    `METHOD:${b.cancelled ? "CANCEL" : "PUBLISH"}`, "BEGIN:VEVENT",
    `UID:${b.code}@openprofile`, `DTSTAMP:${stamp(b.createdAt)}`, `DTSTART:${stamp(b.startsAt)}`, `DTEND:${stamp(b.endsAt)}`,
    `SUMMARY:${esc(`${b.serviceName} — ${b.expertName}`)}`, `LOCATION:${esc(b.place)}`,
    `DESCRIPTION:${esc(`Rezerwacja ${b.code} w ${brand.name}. Zmiana lub odwołanie: ${b.url}`)}`,
    `STATUS:${b.cancelled ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}
