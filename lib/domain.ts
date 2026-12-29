export type Rule = { day: number; start: number; end: number; price: number };
export type Venue = {
  description: string;
  exceptions: Record<string, number[]>;
  lead_minutes: number;
  horizon: number;
  duration: number;
  hold_minutes: number;
  whatsapp: boolean;
  settings_version: number;
  path: string;
  images: string[];
  slug: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  hours: number[][];
  active: boolean;
};
export type Court = {
  id: string;
  name: string;
  kind: string;
  surface: string;
  price: number;
  rules: Rule[];
  venue: string;
  active: boolean;
  photo: string;
  maintenance: boolean;
  version: number;
};
export type Booking = {
  duration: number;
  code: string;
  revision: number;
  id: string;
  court: string;
  day: string;
  hour: number;
  status: string;
  amount: number;
  phone: string;
  customer: string;
  expiresAt: number | null;
};
export const days = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
export function date(offset = 0, now = Date.now()) {
  return new Date(now - 5 * 3600000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const time = (hour: number) => String(hour).padStart(2, "0") + ":00";
export const money = (value: number) => "$" + value.toLocaleString("es-CO");
export function weekday(day: string) {
  return new Date(day + "T12:00Z").getUTCDay();
}
export function rate(
  c: Pick<Court, "rules" | "price">,
  day: string,
  hour: number,
) {
  return (
    c.rules.find(
      (r) =>
        (r.day === -1 || r.day === weekday(day)) &&
        r.start <= hour &&
        hour < r.end,
    )?.price ?? c.price
  );
}

type Schedule = Pick<Venue, "hours"> &
  Partial<Pick<Venue, "exceptions" | "duration" | "horizon" | "lead_minutes">>;
export function hoursFor(v: Schedule, day: string) {
  return v.exceptions?.[day] ?? v.hours[weekday(day)] ?? [0, 0];
}
export function slots(v: Schedule, day: string, now = Date.now()) {
  if (day < date(0, now) || day > date(v.horizon ?? 30, now)) return [];
  const [start, end] = hoursFor(v, day);
  return Array.from(
    { length: Math.max(0, end - start - (v.duration ?? 1) + 1) },
    (_, i) => start + i,
  ).filter(
    (h) =>
      Date.parse(day + "T" + time(h) + ":00-05:00") >=
      now + (v.lead_minutes ?? 60) * 60000,
  );
}
export function turnPrice(
  c: Pick<Court, "price" | "rules">,
  day: string,
  hour: number,
  duration: number,
) {
  return Array.from({ length: duration }, (_, i) =>
    rate(c, day, hour + i),
  ).reduce((sum, p) => sum + p, 0);
}
export function vacant(
  taken: { court: string; hour: number }[] | undefined,
  court: string,
  h: number,
  duration: number,
) {
  return !taken?.some(
    (b) => b.court === court && b.hour >= h && b.hour < h + duration,
  );
}
export function brandUrl(v: Venue, kind: string) {
  return (
    "/api/brand?venue=" + v.slug + "&kind=" + kind + "&v=" + v.settings_version
  );
}
export function weekOf(day: string) {
  const monday =
    Date.parse(day + "T12:00Z") - ((weekday(day) + 6) % 7) * 86400000;
  return Array.from({ length: 7 }, (_, i) =>
    new Date(monday + i * 86400000).toISOString().slice(0, 10),
  );
}
type Usage = Pick<Booking, "day" | "court" | "hour" | "status" | "amount"> & {
  duration?: number;
};
export function dailyTotals(
  day: string,
  venue: Schedule,
  courts: Pick<Court, "id" | "active">[],
  rows: Usage[],
) {
  const [start, end] = hoursFor(venue, day);
  const active = new Set(courts.filter((c) => c.active).map((c) => c.id));
  let capacity = active.size * (end - start),
    occupied = 0,
    revenue = 0,
    confirmed = 0;
  for (const b of rows) {
    if (b.day !== day) continue;
    const usable = active.has(b.court)
      ? Math.max(
          0,
          Math.min(end, b.hour + (b.duration ?? 1)) - Math.max(start, b.hour),
        )
      : 0;
    if (b.status === "Bloqueada" && usable) capacity -= usable;
    if (b.status === "Confirmada") {
      confirmed++;
      revenue += b.amount;
      occupied += usable;
    }
  }
  return {
    day,
    capacity,
    occupied,
    confirmed,
    revenue,
    occupancy: capacity ? (occupied * 100) / capacity : null,
  };
}
export function countdown(expiresAt: number, now: number) {
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  return [Math.floor(remaining / 60), remaining % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export type DayTotals = ReturnType<typeof dailyTotals>;
export type Match = Pick<
  Booking,
  "id" | "court" | "customer" | "day" | "hour" | "amount"
>;
export type Overview = { week: DayTotals[]; upcoming: Match[]; now: number };

export function occupancyLabel(value: number | null) {
  if (value === null) return "—";
  if (value > 0 && value < 0.1) return "<0,1%";
  if (value > 99.9 && value < 100) return ">99,9%";
  return value.toLocaleString("es-CO", { maximumFractionDigits: 1 }) + "%";
}

export function bookingCode(serial: string | number) {
  return "CY-" + String(serial).padStart(6, "0");
}
export type BookingEvent = {
  duration: number;
  revision: number;
  occurred: string;
  event: string;
  actor: string;
  reason: string | null;
  court_name: string;
  day: string;
  hour: number;
  amount: number;
  status: string;
};

export type CourtState = "Activa" | "Inactiva" | "En mantenimiento";
export function courtState(
  c: Pick<Court, "maintenance" | "active">,
): CourtState {
  return c.maintenance ? "En mantenimiento" : c.active ? "Activa" : "Inactiva";
}
export function courtWeek(
  day: string,
  venue: Schedule,
  court: Pick<Court, "id" | "active">,
  rows: Usage[],
) {
  const local = rows.filter((b) => b.court === court.id);
  return weekOf(day).map((d) => dailyTotals(d, venue, [court], local));
}
export type CourtReport = {
  week: DayTotals[];
  upcoming: number;
  firstDay: string | null;
};
