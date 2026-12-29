import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plus,
  Clock3,
} from "lucide-react";
import {
  date,
  weekday,
  days,
  time,
  slots,
  turnPrice,
  hoursFor,
  money,
  type Venue,
  type Court,
  type Booking,
} from "../../lib/domain";

export const prettyDate = (day: string) =>
  new Date(day + "T12:00Z").toLocaleDateString("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function shift(day: string, offset: number) {
  return new Date(Date.parse(day + "T12:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
type DateProps = { day: string; change: (d: string) => void };
export function DayTools({
  day,
  change,
  create,
  label = "Reserva o bloqueo",
}: DateProps & { create: () => void; label?: string }) {
  return (
    <div className="row tools">
      <div className="row switchDate">
        <button
          aria-label="Día anterior"
          className="light"
          onClick={() => change(shift(day, -1))}
        >
          <ChevronLeft size={17} />
        </button>
        <label className="localDate">
          <CalendarDays size={17} />
          {prettyDate(day)}
          <input
            aria-label="Día de agenda"
            type="date"
            value={day}
            onChange={(e) => e.target.value && change(e.target.value)}
          />
        </label>
        <button
          aria-label="Día siguiente"
          className="light"
          onClick={() => change(shift(day, 1))}
        >
          <ChevronRight size={17} />
        </button>
        <button className="link" onClick={() => change(date())}>
          Hoy
        </button>
      </div>
      <button className="btn" onClick={create}>
        <Plus size={18} />
        {label}
      </button>
    </div>
  );
}
type Props = {
  venue: Venue;
  courts: Court[];
  today: Booking[];
  create: (c: Court, h: number) => void;
  inspect: (id: string) => void;
  picker?: boolean;
};
export function Agenda({
  day,
  change,
  venue,
  courts,
  today,
  create,
  inspect,
  picker = false,
}: Props & DateProps) {
  const [selected, setSelected] = useState("");
  const [now, tick] = useState<number>();
  useEffect(() => {
    tick(Date.now());
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const current =
    now && day === date(0, now)
      ? new Date(now - 5 * 3600000).getUTCHours()
      : -1;
  const team = courts.filter((c) => !selected || selected === c.id);
  const filled = new Map(
    today
      .filter((b) => !["Cancelada", "Expirada"].includes(b.status))
      .flatMap((b) =>
        Array.from(
          { length: b.duration },
          (_, i) => [b.court + "-" + (b.hour + i), b] as const,
        ),
      ),
  );
  const free = slots(venue, day, now);
  const booking = (c: Court, h: number) => filled.get(c.id + "-" + h);
  const canBook = (c: Court, h: number) =>
    venue.active &&
    c.active &&
    free.includes(h) &&
    Array.from({ length: venue.duration }, (_, i) => !booking(c, h + i)).every(
      Boolean,
    );
  const available = (c: Court) => free.filter((h) => canBook(c, h));
  const [start, end] = hoursFor(venue, day);
  const hours = Array.from({ length: 24 }, (_, i) => i).filter(
    (h) =>
      (h >= start && h < end && h >= current && day >= date(0, now)) ||
      team.some((c) => booking(c, h)),
  );
  const first = 1 - (weekday(day) || 7);
  if (picker)
    return (
      <>
        <p>
          {prettyDate(day)} · Selecciona un turno de {venue.duration * 60} min.
        </p>
        {!courts.some((c) => available(c).length) ? (
          <p>No quedan turnos para esta fecha. Cambia el día en la agenda.</p>
        ) : (
          courts.map(
            (c) =>
              available(c).length > 0 && (
                <section className="pickHours" key={c.id}>
                  <h3>{c.name}</h3>
                  <div className="times">
                    {available(c).map((h) => (
                      <button
                        className="light"
                        key={h}
                        onClick={() => create(c, h)}
                      >
                        {time(h)}
                        <small>
                          {money(turnPrice(c, day, h, venue.duration))}
                        </small>
                      </button>
                    ))}
                  </div>
                </section>
              ),
          )
        )}
      </>
    );
  function cell(c: Court, h: number) {
    const b = booking(c, h);
    if (b)
      return (
        <button
          onClick={() => inspect(b.id)}
          className={"bookSlot " + b.status}
        >
          <span className="slotName">
            {b.customer} · {time(b.hour)} – {time(b.hour + b.duration)}
          </span>
          <span>
            {b.status}
            {b.status !== "Bloqueada" ? " · " + money(b.amount) : ""}
          </span>
        </button>
      );
    if (canBook(c, h))
      return (
        <button
          className="openSlot"
          aria-label={"Reservar o bloquear " + c.name + " a las " + time(h)}
          onClick={() => create(c, h)}
        >
          <Plus size={15} /> {money(turnPrice(c, day, h, venue.duration))}
        </button>
      );
    return (
      <span className="closedSlot">
        {c.maintenance
          ? "Mantenimiento"
          : !c.active || !venue.active
            ? "Inactiva"
            : h < current
              ? "Finalizado"
              : "No disponible"}
      </span>
    );
  }
  return (
    <section className="schedule">
      <div className="seven">
        {Array.from({ length: 7 }, (_, i) => {
          const d = shift(day, first + i);
          return (
            <button
              key={d}
              type="button"
              aria-label={days[weekday(d)] + " " + prettyDate(d)}
              aria-pressed={d === day}
              className={d === date() ? "isToday" : ""}
              onClick={() => change(d)}
            >
              {days[weekday(d)].slice(0, 3)}
              <b>{Number(d.slice(-2))}</b>
            </button>
          );
        })}
      </div>
      <div className="row filters">
        <label>
          Cancha
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Todas las canchas</option>
            {courts.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <span>
          <Clock3 size={15} />
          {team.reduce((n, c) => n + available(c).length, 0)} horarios de{" "}
          {venue.duration * 60} min
        </span>
      </div>
      {!courts.length ? (
        <p>Agrega una cancha para abrir tu agenda.</p>
      ) : !hours.length ? (
        <p>No hay turnos para mostrar en esta fecha.</p>
      ) : (
        <>
          <div className="calendarGrid">
            <table>
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  {team.map((c) => (
                    <th scope="col" key={c.id}>
                      {c.name}
                      <small>{c.kind}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hours.map((h) => (
                  <tr className={h === current ? "currentHour" : ""} key={h}>
                    <th scope="row">
                      {time(h)}
                      {h === current && <small>Ahora</small>}
                    </th>
                    {team.map((c) => (
                      <td key={c.id}>{cell(c, h)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="timeline">
            {hours
              .filter(
                (h) =>
                  h === current ||
                  team.some((c) => booking(c, h) || canBook(c, h)),
              )
              .map((h) => (
                <div className={h === current ? "currentHour" : ""} key={h}>
                  <strong>
                    {time(h)}
                    {h === current && <small>Ahora</small>}
                  </strong>
                  <div>
                    {team
                      .filter(
                        (c) => h === current || booking(c, h) || canBook(c, h),
                      )
                      .map((c) => (
                        <div key={c.id}>
                          <b>{c.name}</b>
                          {cell(c, h)}
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            {!team.some((c) => available(c).length) && (
              <p>No hay turnos libres para reservar en esta fecha.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
