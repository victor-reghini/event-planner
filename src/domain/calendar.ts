import type { CalendarEntryDTO } from "../shared/types.ts";
import { shiftIsoDate } from "./planning.ts";

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, "");
}

export function generateIcsCalendar(
  groupName: string,
  entries: CalendarEntryDTO[],
  generatedAt: Date = new Date()
): string {
  const stamp = generatedAt
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Event Planner//Planejamento de Eventos//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(groupName)}`,
  ];

  for (const entry of entries) {
    const dtStart = toIcsDate(entry.date);
    const dtEndExclusive = toIcsDate(shiftIsoDate(entry.endDate || entry.date, 1));
    const prefix =
      entry.entryType === "milestone"
        ? "[Marco] "
        : entry.entryType === "item"
          ? "[Atividade] "
          : "";
    const summary = `${prefix}${entry.title}`;
    const descParts = [`Evento: ${entry.eventTitle}`];
    if (entry.theme) descParts.push(`Tema: ${entry.theme}`);
    if (entry.area) descParts.push(`Frente: ${entry.area}`);
    descParts.push(`Status: ${entry.status}`);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${entry.entryType}-${entry.id}@event-planner.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEndExclusive}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join(" | "))}`
    );

    if (entry.location) {
      lines.push(`LOCATION:${escapeIcsText(entry.location)}`);
    }

    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function buildGoogleCalendarAddUrl(entry: CalendarEntryDTO): string {
  const start = toIcsDate(entry.date);
  const end = toIcsDate(shiftIsoDate(entry.endDate || entry.date, 1));
  const detailsParts = [`Evento: ${entry.eventTitle}`];
  if (entry.theme) detailsParts.push(`Tema: ${entry.theme}`);
  if (entry.area) detailsParts.push(`Frente: ${entry.area}`);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: entry.title,
    dates: `${start}/${end}`,
    details: detailsParts.join(" | "),
  });

  if (entry.location) {
    params.set("location", entry.location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function getWeekDates(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = date.getUTCDay(); // 0=Dom..6=Sab
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = shiftIsoDate(anchorIso, mondayOffset);
  return Array.from({ length: 7 }, (_, i) => shiftIsoDate(monday, i));
}

export function getMonthGridDates(year: number, monthIndex0: number): string[] {
  const firstDayIso = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-01`;
  const firstDate = new Date(Date.UTC(year, monthIndex0, 1));
  const dow = firstDate.getUTCDay();
  const leadingOffset = dow === 0 ? -6 : 1 - dow;
  const gridStart = shiftIsoDate(firstDayIso, leadingOffset);
  return Array.from({ length: 42 }, (_, i) => shiftIsoDate(gridStart, i));
}
