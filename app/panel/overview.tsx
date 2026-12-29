import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarCheck,
  ChartColumn,
  Clock3,
  CalendarDays,
  Timer,
  Wallet,
  CheckCircle2,
  MessageCircle,
  Goal,
} from "lucide-react";
import {
  occupancyLabel as pct,
  countdown,
  date,
  days,
  money,
  time,
  weekday,
  type Booking,
  type Court,
  type Match,
  type Overview,
} from "../../lib/domain";
import { prettyDate } from "./agenda";

type Props = {
  overview: Overview;
  day: string;
  pending: Booking[];
  courts: Court[];
  selectDay: (d: string) => void;
  agenda: string;
  matchLink: (m: Match) => string;
  action: (b: Booking, status: string, label: string) => React.ReactNode;
};
const compact = (n: number) =>
  n >= 1000000
    ? "$" +
      (n / 1000000).toLocaleString("es-CO", { maximumFractionDigits: 1 }) +
      " M"
    : n >= 1000
      ? "$" +
        (n / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 }) +
        " mil"
      : money(n);

function WeekChart({
  overview: { week },
  day,
  selectDay,
}: Pick<Props, "overview" | "day" | "selectDay">) {
  const [cash, toggle] = useState(false);
  const max = cash ? Math.max(1, ...week.map((d) => d.revenue)) : 100;
  const total = week.reduce((s, d) => s + d.revenue, 0);
  const size = week.reduce((s, d) => s + d.capacity, 0),
    filled = week.reduce((s, d) => s + d.occupied, 0);
  return (
    <section className="dashCard trends">
      <div className="dashHead">
        <h3>Actividad semanal</h3>
        <div className="switchGraph">
          <button aria-pressed={!cash} onClick={() => toggle(false)}>
            Ocupación
          </button>
          <button aria-pressed={cash} onClick={() => toggle(true)}>
            Ingresos
          </button>
        </div>
      </div>
      <div className="rangeLabel">
        {prettyDate(week[0].day)} – {prettyDate(week[6].day)}
      </div>
      <div className="chartTotal">
        <strong>
          {cash ? money(total) : pct(size ? (100 * filled) / size : null)}
        </strong>
        {cash
          ? "COP proyectados"
          : size
            ? filled + " de " + size + " horas ocupadas"
            : "Sin horas habilitadas"}
      </div>
      <div
        className="bars"
        role="group"
        aria-label={cash ? "Ingresos proyectados por día" : "Ocupación por día"}
      >
        {week.map((d) => {
          const value = cash ? d.revenue : d.occupancy;
          const label = cash
            ? money(d.revenue) + " COP"
            : d.capacity
              ? pct(d.occupancy) +
                " · " +
                d.occupied +
                " de " +
                d.capacity +
                " horas"
              : "Sin horas";
          const title = prettyDate(d.day) + " · " + label;
          return (
            <button
              key={d.day}
              aria-pressed={day === d.day}
              title={title}
              aria-label={title}
              onClick={() => selectDay(d.day)}
            >
              <span>{cash ? compact(d.revenue) : pct(d.occupancy)}</span>
              <div className={"track" + (value === null ? " unavailable" : "")}>
                <i
                  style={{
                    minHeight: value ? 2 : 0,
                    height: ((value ?? 0) * 100) / max + "%",
                  }}
                />
              </div>
              <span>
                {days[weekday(d.day)].slice(0, 3)}
                <b>{Number(d.day.slice(-2))}</b>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function OwnerOverview(props: Props) {
  const { overview, day, pending, courts, action, agenda, matchLink } = props;
  const [now, tick] = useState(overview.now);
  useEffect(() => {
    const start = performance.now();
    const update = () => tick(overview.now + performance.now() - start);
    update();
    const timer = setInterval(update, pending.length ? 1000 : 15000);
    return () => clearInterval(timer);
  }, [overview.now, pending.length]);
  const summary = overview.week.find((d) => d.day === day)!;
  const requests = pending
    .filter((b) => b.expiresAt && b.expiresAt > now)
    .sort((a, b) => a.expiresAt! - b.expiresAt!);
  const matches = overview.upcoming.filter(
    (b) => Date.parse(b.day + "T" + time(b.hour) + ":00-05:00") > now,
  );
  const name = (id: string) => courts.find((c) => c.id === id)?.name;
  const stats = [
    [Wallet, "Ingresos proyectados", money(summary.revenue), "COP · del día"],
    [CalendarCheck, "Confirmadas", summary.confirmed, "Reservas del día"],
    [
      ChartColumn,
      "Ocupación confirmada",
      pct(summary.occupancy),
      summary.capacity
        ? summary.occupied + " de " + summary.capacity + " horas"
        : "Sin horas",
    ],
    [Clock3, "Por confirmar", requests.length, "Todas las fechas"],
  ] as const;
  return (
    <div className="overview">
      <div className="dailyNumbers">
        {stats.map(([Icon, label, value, hint]) => (
          <section key={label} className="dashCard stat">
            <div>
              <Icon size={17} />
              {label}
            </div>
            <strong>{value}</strong>
            <small>{hint}</small>
          </section>
        ))}
      </div>
      <div className="overviewPair">
        <WeekChart {...props} />
        <section className="dashCard upcoming">
          <div className="dashHead">
            <h3>Próximos partidos</h3>
            <Goal size={20} />
          </div>
          <div className="rangeLabel">Confirmados desde ahora</div>
          {!matches.length ? (
            <div className="calm">
              <CalendarDays />
              <b>Sin partidos próximos</b>Las reservas que confirmes aparecerán
              aquí.
            </div>
          ) : (
            matches.map((m) => (
              <Link className="match" key={m.id} href={matchLink(m)}>
                <div>
                  <b>{time(m.hour)}</b>
                  <small>
                    {m.day === date(0, now)
                      ? "Hoy"
                      : m.day === date(1, now)
                        ? "Mañana"
                        : prettyDate(m.day).split(" de ").slice(0, 2).join(" ")}
                  </small>
                </div>
                <div>
                  <b>{m.customer}</b>
                  <small>
                    {name(m.court)} · {money(m.amount)}
                  </small>
                </div>
                <ArrowUpRight size={16} />
              </Link>
            ))
          )}
          <Link href={agenda} className="link">
            Abrir agenda <ArrowUpRight size={16} />
          </Link>
        </section>
      </div>
      <section className="dashCard requests">
        <div className="dashHead">
          <h3>
            Solicitudes pendientes <span>{requests.length}</span>
          </h3>
          <small>Primero las que vencen antes</small>
        </div>
        {!requests.length ? (
          <div className="allClear">
            <CheckCircle2 size={18} />
            Estás al día. No hay solicitudes pendientes.
          </div>
        ) : (
          requests.map((b) => (
            <div className="request" key={b.id} id={b.id}>
              <div className="requestInfo">
                <b>
                  {b.customer} · {b.code}
                </b>
                <div>
                  {name(b.court)} · {prettyDate(b.day)} · {time(b.hour)} ·{" "}
                  {money(b.amount)}
                </div>
                <a
                  className="link"
                  href={"https://wa.me/57" + b.phone}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={15} />
                  {b.phone}
                </a>
              </div>
              <span
                className={
                  "expires" + (b.expiresAt! - now <= 300000 ? " urgent" : "")
                }
                role="timer"
              >
                <Timer size={16} />
                Vence en {countdown(b.expiresAt!, now)}
              </span>
              <div className="decide">
                {action(b, "Cancelada", "Rechazar")}
                {action(b, "Confirmada", "Confirmar")}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
