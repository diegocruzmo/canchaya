import { useEffect, useState } from "react";
import {
  CalendarClock,
  History,
  MessageCircle,
  Search,
  ChevronRight,
} from "lucide-react";
import {
  date,
  time,
  money,
  turnPrice,
  vacant,
  slots,
  type Booking,
  type Court,
  type Venue,
  type BookingEvent,
} from "../../lib/domain";
import { Form, Submit } from "../ui";
import { prettyDate } from "./agenda";
export type Operation =
  "Reprogramar" | "Historial" | "Cancelar" | "Rechazar" | "Desbloquear";
type Manage = (b: Booking, mode: Operation) => void;
type Action = (b: Booking, status: string, title: string) => React.ReactNode;
export function BookingTools({
  b,
  manage,
  action,
}: {
  b: Booking;
  manage: Manage;
  action: Action;
}) {
  const live = ["Pendiente", "Confirmada"].includes(b.status);
  return (
    <div className="recordTools">
      <button className="link" onClick={() => manage(b, "Historial")}>
        <History size={16} />
        Historial
      </button>
      {live &&
        Date.parse(b.day + "T" + time(b.hour) + ":00-05:00") > Date.now() && (
          <button className="light" onClick={() => manage(b, "Reprogramar")}>
            <CalendarClock size={16} />
            Reprogramar
          </button>
        )}
      {b.status === "Pendiente" && action(b, "Confirmada", "Confirmar")}
      {(live || b.status === "Bloqueada") &&
        action(
          b,
          "Cancelada",
          b.status === "Bloqueada"
            ? "Desbloquear"
            : b.status === "Pendiente"
              ? "Rechazar"
              : "Cancelar",
        )}
    </div>
  );
}
export function Records({
  bookings,
  venue,
  courts,
  manage,
  action,
}: {
  bookings: Booking[];
  venue: Venue;
  courts: Court[];
  manage: Manage;
  action: Action;
}) {
  const [query, search] = useState(""),
    [state, filter] = useState(""),
    [court, choose] = useState("");
  const [lookup, set] = useState<{
    key: string;
    items: Booking[];
    error?: boolean;
  }>();
  const text = query.trim().toLowerCase();
  const code = /^cy-?\d{1,16}$/.test(text) ? text : "";
  useEffect(() => {
    if (!code) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          "/api/records?slug=" +
            venue.slug +
            "&code=" +
            encodeURIComponent(code),
          { signal: abort.signal },
        );
        if (!res.ok) throw Error();
        const items = await res.json();
        if (!abort.signal.aborted) set({ key: code, items });
      } catch {
        if (!abort.signal.aborted) set({ key: code, items: [], error: true });
      }
    }, 240);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [venue.slug, code, bookings]);
  const loading = code && lookup?.key !== code;
  const shown = (code ? (lookup?.items ?? []) : bookings)
    .filter(
      (b) =>
        (!court || court === b.court) &&
        (!state || state === b.status) &&
        (code ||
          [b.customer, b.phone, b.status, b.code].some((v) =>
            v.toLowerCase().includes(text),
          )),
    )
    .sort(
      (a, b) =>
        Number(b.status === "Pendiente") - Number(a.status === "Pendiente") ||
        a.day.localeCompare(b.day) ||
        a.hour - b.hour,
    );
  return (
    <section className="bookingList">
      <div className="recordFilters">
        <label>
          <Search size={16} />
          Buscar reservas
          <input
            type="search"
            value={query}
            placeholder="Nombre, celular o CY-…"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Estado
          <select value={state} onChange={(e) => filter(e.target.value)}>
            <option value="">Todos los estados</option>
            {[
              "Pendiente",
              "Confirmada",
              "Cancelada",
              "Expirada",
              "Bloqueada",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Cancha
          <select value={court} onChange={(e) => choose(e.target.value)}>
            <option value="">Todas las canchas</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <p>
          {code ? "Código · todas las fechas" : "Reservas del día y pendientes"}{" "}
          {!loading && " · " + shown.length}
        </p>
        {(text || state || court) && (
          <button
            className="link"
            onClick={() => {
              search("");
              filter("");
              choose("");
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>
      {loading ? (
        <p role="status">Buscando…</p>
      ) : code && lookup?.error ? (
        <p role="alert">No se pudo consultar el código.</p>
      ) : !shown.length ? (
        <div className="box">
          No se encontraron reservas. Prueba otra fecha o busca el código
          completo con el prefijo CY-.
        </div>
      ) : (
        shown.map((b) => (
          <div className="box record" id={b.id} key={b.id}>
            <div className="row">
              <span className="recordCode">{b.code}</span>
              <span className={"state " + b.status}>{b.status}</span>
            </div>
            <h3>{b.customer}</h3>
            <p>
              {courts.find((c) => c.id === b.court)?.name} · {prettyDate(b.day)}{" "}
              · {time(b.hour)} – {time(b.hour + b.duration)}{" "}
              {b.amount > 0 && <strong> · {money(b.amount)}</strong>}
            </p>
            {b.phone && (
              <a
                className="link"
                href={"https://wa.me/57" + b.phone}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={16} />
                {b.phone}
              </a>
            )}
            <BookingTools {...{ b, manage, action }} />
          </div>
        ))
      )}
    </section>
  );
}
function HistoryList({ b, slug }: { b: Booking; slug: string }) {
  const [events, set] = useState<BookingEvent[]>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/records?slug=" + slug + "&id=" + b.id, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then(set)
      .catch(() => {
        if (!controller.signal.aborted) set([]);
      });
    return () => controller.abort();
  }, [b.id, slug, b.revision]);
  if (!events) return <p className="loading">Consultando historial…</p>;
  if (!events.length)
    return <p role="alert">No pudimos consultar el historial.</p>;
  return (
    <ol className="log">
      {events.map((e, i) => {
        const prev = events[i + 1];
        return (
          <li key={e.revision}>
            <b>
              {e.event} · {e.actor}
            </b>
            <small>
              {new Date(e.occurred).toLocaleString("es-CO", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "America/Bogota",
              })}
            </small>
            {prev && e.event === "Reprogramación" && (
              <del>
                {prev.court_name} · {prettyDate(prev.day)} · {time(prev.hour)} –{" "}
                {time(prev.hour + prev.duration)} · {money(prev.amount)}
              </del>
            )}
            <div>
              {e.court_name} · {prettyDate(e.day)} · {time(e.hour)} –{" "}
              {time(e.hour + e.duration)} · {money(e.amount)}
            </div>
            <div>{e.status}</div>
            {e.reason && <p>Motivo: {e.reason}</p>}
          </li>
        );
      })}
    </ol>
  );
}
type EditProps = {
  b: Booking;
  venue: Venue;
  courts: Court[];
  mode: Operation;
  close: () => void;
  done: (day?: string) => void;
};
function Identity({ b, venue }: { b: Booking; venue: Venue }) {
  return (
    <>
      <input type="hidden" name="id" value={b.id} />
      <input type="hidden" name="slug" value={venue.slug} />
      <input type="hidden" name="revision" value={b.revision} />
    </>
  );
}
function Reschedule({ b, venue, courts, done }: EditProps) {
  const active = courts.filter((c) => c.active);
  const [courtId, choose] = useState(
    active.find((c) => c.id === b.court)?.id ?? active[0]?.id,
  );
  const [day, change] = useState(b.day),
    [hour, select] = useState<number>();
  const [taken, set] = useState<{ court: string; hour: number }[]>(),
    [failed, error] = useState(false);
  const target = active.find((c) => c.id === courtId);
  useEffect(() => {
    let live = true;
    set(undefined);
    error(false);
    async function load() {
      try {
        const res = await fetch("/api?day=" + day);
        if (!res.ok) throw Error();
        const items = await res.json();
        if (live) {
          set(items);
          error(false);
        }
      } catch {
        if (live) error(true);
      }
    }
    load();
    const timer = setInterval(load, 12000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [day]);
  if (!target || !venue.active)
    return <p>Necesitas una sede y una cancha activas para reprogramar.</p>;
  const same = day === b.day && courtId === b.court;
  const other = same
    ? taken?.filter(
        (x) =>
          x.court !== courtId ||
          x.hour < b.hour ||
          x.hour >= b.hour + b.duration,
      )
    : taken;
  const hours = slots(venue, day).filter(
    (h) => (!same || h !== b.hour) && vacant(other, courtId, h, venue.duration),
  );
  return (
    <Form op="reschedule" done={() => done(day)}>
      <Identity {...{ b, venue }} />
      <label>
        Nueva cancha
        <select
          name="court"
          value={courtId}
          onChange={(e) => {
            choose(e.target.value);
            select(undefined);
          }}
        >
          {active.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.kind}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nueva fecha{" "}
        <span className="moveDate localDate">
          <CalendarClock size={18} />
          {prettyDate(day)}
          <input
            aria-label="Nueva fecha"
            type="date"
            name="day"
            required
            min={date()}
            max={date(venue.horizon)}
            value={day}
            onChange={(e) => {
              if (e.target.value) {
                change(e.target.value);
                select(undefined);
              }
            }}
          />
        </span>
      </label>
      {failed ? (
        <p role="alert">No se pudo actualizar la disponibilidad.</p>
      ) : !taken ? (
        <p className="loading">Consultando horarios…</p>
      ) : !hours.length ? (
        <p>No hay otros turnos libres. Elige otra fecha o cancha.</p>
      ) : (
        <>
          <div className="times">
            {hours.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={hour === h}
                className={hour === h ? "" : "light"}
                onClick={() => select(h)}
              >
                {time(h)}
                <small>
                  {money(turnPrice(target, day, h, venue.duration))}
                </small>
              </button>
            ))}
          </div>
          {hour !== undefined &&
            (hours.includes(hour) ? (
              <>
                <input type="hidden" name="hour" value={hour} />
                <input type="hidden" name="duration" value={venue.duration} />
                <input
                  type="hidden"
                  name="amount"
                  value={turnPrice(target, day, hour, venue.duration)}
                />
                <div className="summary">
                  <strong>
                    {target.name} · {time(hour)} – {time(hour + venue.duration)}
                  </strong>
                  <div>{prettyDate(day)}</div>
                  <div className="row">
                    {money(b.amount)} <ChevronRight size={16} />
                    <strong>
                      {money(turnPrice(target, day, hour, venue.duration))} COP
                    </strong>
                  </div>
                </div>
                <p>
                  Al guardar se libera el turno anterior. El código y el estado
                  se mantienen.
                  {b.status === "Pendiente"
                    ? " El plazo para confirmar sigue corriendo."
                    : ""}
                </p>
                <Submit>Guardar nuevo turno</Submit>
              </>
            ) : (
              <p role="alert">Ese turno se acaba de ocupar. Elige otra hora.</p>
            ))}
        </>
      )}
    </Form>
  );
}
export function EditBooking(props: EditProps) {
  const { b, mode, venue, courts, close, done } = props;
  return (
    <>
      <div className="summary">
        <b>
          {b.code} · {b.customer}
        </b>
        <div>
          {courts.find((c) => c.id === b.court)?.name} · {prettyDate(b.day)}
        </div>
        <div>
          {time(b.hour)} – {time(b.hour + b.duration)} · {money(b.amount)}
        </div>
      </div>
      {mode === "Historial" ? (
        <HistoryList b={b} slug={venue.slug} />
      ) : mode === "Reprogramar" ? (
        <Reschedule {...props} />
      ) : (
        <Form op="status" done={() => done()}>
          <Identity {...{ b, venue }} />
          <input type="hidden" name="status" value="Cancelada" />
          <p>
            El horario volverá a quedar disponible si aún se puede reservar.
            Esta acción no se puede deshacer.
          </p>
          <label>
            Motivo interno (opcional)
            <input
              name="reason"
              maxLength={250}
              placeholder="Ej. Cambio solicitado por el cliente"
            />
          </label>
          <div className="cancelOptions">
            <button type="button" className="light" onClick={close}>
              Conservar turno
            </button>
            <button type="submit">
              {mode === "Cancelar"
                ? "Cancelar reserva"
                : mode === "Rechazar"
                  ? "Rechazar solicitud"
                  : "Liberar turno"}
            </button>
          </div>
        </Form>
      )}
    </>
  );
}
