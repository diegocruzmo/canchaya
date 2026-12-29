"use client";
import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ChevronDown,
  MapPin,
  Search,
  UsersRound,
  SlidersHorizontal,
  Clock3,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import {
  date,
  slots,
  turnPrice,
  vacant,
  brandUrl,
  time,
  money,
  type Venue,
  type Court,
} from "../lib/domain";
import { Customer, Form, Header, Modal, Submit, Logo } from "./ui";
export default function Explore({
  venues,
  courts,
  single = false,
}: {
  venues: Venue[];
  courts: Court[];
  single?: boolean;
}) {
  const [week, setWeek] = useState(0);
  const [city, C] = useState(""),
    [kind, K] = useState(""),
    [day, D] = useState(date()),
    [filter, F] = useState(""),
    [results, R] = useState(false);
  const [court, S] = useState<Court>(),
    [hour, H] = useState<number>(),
    [busy, B] = useState<{ court: string; hour: number }[]>(),
    [err, E] = useState(false);
  const venue = (c: Court) => venues.find((v) => v.slug === c.venue)!;
  const v = venues[0];
  const horizon = court
    ? venue(court).horizon
    : Math.max(1, ...venues.map((v) => v.horizon));
  const gallery = single ? v.images.filter((k) => k.startsWith("photo")) : [];
  const [picture, view] = useState("");

  useEffect(() => {
    let live = true;
    B(undefined);
    E(false);
    async function update() {
      try {
        const res = await fetch("/api?day=" + day);
        if (!res.ok) throw Error();
        const data = await res.json();
        if (live) {
          B(data);
          E(false);
        }
      } catch {
        if (live) E(true);
      }
    }
    update();
    const timer = setInterval(update, 20000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [day]);
  const available = (c: Court) =>
    slots(venue(c), day).filter((h) =>
      vacant(busy, c.id, h, venue(c).duration),
    );
  const list = courts.filter(
    (c) =>
      (!city || city === venue(c).city) &&
      (!kind || kind === c.kind) &&
      (!results || available(c).length > 0) &&
      (!filter || available(c).includes(Number(filter))),
  );
  function open(c: Court, h?: number) {
    S(c);
    H(h);
  }
  const dateField = (
    <label className="date">
      <CalendarDays />
      <span>
        Fecha
        <strong>
          {day === date() ? "Hoy, " : ""}
          {new Date(day + "T12:00Z").toLocaleDateString("es-CO", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "America/Bogota",
          })}
        </strong>
      </span>
      <ChevronDown />
      <input
        aria-label="Fecha"
        type="date"
        value={day}
        min={date()}
        max={date(horizon)}
        onChange={(e) => {
          if (e.target.value) {
            D(e.target.value);
            setWeek(
              Math.floor(
                Math.round(
                  (Date.parse(e.target.value) - Date.parse(date())) / 86400000,
                ) / 7,
              ),
            );
            H(undefined);
          }
        }}
      />
    </label>
  );
  return (
    <>
      <Header />
      <main>
        <section
          className={"hero " + (single ? "single" : "")}
          style={
            single && v.images.includes("cover")
              ? {
                  backgroundImage:
                    "linear-gradient(90deg,#00281ff2,#00281f55),url(" +
                    brandUrl(v, "cover") +
                    ")",
                }
              : undefined
          }
        >
          <div className="wrap">
            {single ? (
              <>
                {v.images.includes("logo") && (
                  <img
                    className="venueLogo"
                    src={brandUrl(v, "logo")}
                    alt={v.name}
                  />
                )}
                <small>RESERVAS EN LÍNEA</small>
                <h1>{v.name}</h1>
                <p>
                  <a
                    href={
                      "https://www.google.com/maps/search/?api=1&query=" +
                      encodeURIComponent(
                        v.address + ", " + v.city + ", Colombia",
                      )
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {v.address} · {v.city} ↗
                  </a>
                </p>
              </>
            ) : (
              <>
                <div className="badge">
                  <i /> Reservas de fútbol en Colombia
                </div>
                <h1>
                  Reserva tu cancha.
                  <br />
                  <em>Arma el partido.</em>
                </h1>
                <p>
                  Encuentra y reserva canchas de fútbol en minutos, sin
                  registrarte.
                </p>
              </>
            )}
          </div>
        </section>
        <div className="wrap">
          <div className="search">
            {single ? (
              <label>
                <Clock3 />
                <span>
                  Hora
                  <select value={filter} onChange={(e) => F(e.target.value)}>
                    <option value="">Cualquier hora</option>
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>
                        {time(i)}
                      </option>
                    ))}
                  </select>
                </span>
                <ChevronDown />
              </label>
            ) : (
              <label>
                <MapPin />
                <span>
                  Ciudad
                  <select value={city} onChange={(e) => C(e.target.value)}>
                    <option value="">Todas las ciudades</option>
                    {[...new Set(venues.map((v) => v.city))].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </span>
                <ChevronDown />
              </label>
            )}
            {dateField}
            <label>
              <UsersRound />
              <span>
                Tipo de cancha
                <select value={kind} onChange={(e) => K(e.target.value)}>
                  <option value="">Todos los tipos</option>
                  {[...new Set(courts.map((c) => c.kind))].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </span>
              <ChevronDown />
            </label>
            <button
              onClick={() => {
                R(true);
                document
                  .getElementById("canchas")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <Search size={20} />
              Buscar canchas
            </button>
          </div>
          {single && (
            <div className="venueStory">
              {v.description && <p>{v.description}</p>}
              {gallery.map((k) => (
                <button key={k} onClick={() => view(k)}>
                  <img src={brandUrl(v, k)} alt={"Foto de " + v.name} />
                </button>
              ))}
            </div>
          )}
          {picture && (
            <Modal title={v.name} close={() => view("")}>
              <img
                className="publicImage"
                src={brandUrl(v, picture)}
                alt={v.name}
              />
            </Modal>
          )}
          <section id="canchas">
            <div className="row">
              <h2>
                {results
                  ? "Resultados de búsqueda"
                  : single
                    ? "Elige tu cancha"
                    : "Canchas destacadas"}
              </h2>
              {results || single ? (
                <button
                  className="link"
                  onClick={() => {
                    C("");
                    K("");
                    F("");
                    R(false);
                    D(date());
                    setWeek(0);
                  }}
                >
                  <SlidersHorizontal size={17} />
                  Restablecer
                </button>
              ) : (
                <button className="link" onClick={() => R(true)}>
                  Ver todas <ArrowRight size={18} />
                </button>
              )}
            </div>
            <div className="rail" aria-label="Fechas disponibles">
              <button
                aria-label="Semana anterior"
                disabled={!week}
                onClick={() => setWeek(week - 1)}
              >
                <ChevronLeft />
              </button>
              {Array.from(
                {
                  length: Math.min(
                    7,
                    Math.min(90, Math.max(1, ...venues.map((v) => v.horizon))) +
                      1 -
                      week * 7,
                  ),
                },
                (_, j) => {
                  const n = week * 7 + j,
                    d = date(n),
                    local = new Date(d + "T12:00Z"),
                    fmt = (opts: Intl.DateTimeFormatOptions) =>
                      local
                        .toLocaleDateString("es-CO", {
                          ...opts,
                          timeZone: "America/Bogota",
                        })
                        .replace(".", "");
                  return (
                    <button
                      key={d}
                      aria-pressed={day === d}
                      onClick={() => D(d)}
                    >
                      <span>{!n ? "Hoy" : fmt({ weekday: "short" })}</span>
                      <b>{fmt({ day: "numeric" })}</b>
                      <span>{fmt({ month: "short" })}</span>
                    </button>
                  );
                },
              )}
              <button
                aria-label="Semana siguiente"
                disabled={
                  week >=
                  Math.floor(Math.max(1, ...venues.map((v) => v.horizon)) / 7)
                }
                onClick={() => setWeek(week + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            {err ? (
              <p role="alert">
                No pudimos actualizar la disponibilidad. Reintentaremos en unos
                segundos.
              </p>
            ) : !busy ? (
              <p role="status" className="loading">
                Consultando horarios disponibles…
              </p>
            ) : (
              <>
                <div className="grid pitches">
                  {list.slice(0, results || single ? undefined : 3).map((c) => {
                    const hours = filter ? [Number(filter)] : available(c);
                    const price = hours.length
                      ? Math.min(
                          ...hours.map((h) =>
                            turnPrice(c, day, h, venue(c).duration),
                          ),
                        )
                      : c.price;
                    return (
                      <article key={c.id}>
                        <div className="pic">
                          <img src={c.photo} alt={c.name} />
                          <b>
                            <UsersRound size={15} />
                            {c.kind}
                          </b>
                        </div>
                        <div className="info">
                          <h3>{c.name}</h3>
                          <p>
                            <MapPin size={16} />
                            {venue(c).address}, {venue(c).city}
                          </p>
                          <div className="quick">
                            {hours.slice(0, 3).map((h) => (
                              <button
                                className="light"
                                key={h}
                                onClick={() => open(c, h)}
                              >
                                {time(h)}
                              </button>
                            ))}
                            {hours.length > 3 && (
                              <button
                                className="light"
                                aria-label={
                                  "Ver todos los horarios de " + c.name
                                }
                                onClick={() => open(c)}
                              >
                                +{hours.length - 3}
                              </button>
                            )}
                            {!hours.length && (
                              <span>Sin turnos para esta fecha</span>
                            )}
                          </div>
                          <div className="row">
                            {hours.length ? (
                              <span>
                                Desde <strong>{money(price)}</strong> /{" "}
                                {venue(c).duration} h
                              </span>
                            ) : (
                              <span>Prueba otra fecha</span>
                            )}
                            <button
                              onClick={() =>
                                open(c, filter ? Number(filter) : undefined)
                              }
                            >
                              {hours.length ? "Reservar cancha" : "Ver fechas"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {!list.length && (
                  <div className="box">
                    <h3>No hay turnos con estos filtros</h3>
                    <p>Prueba otra hora, modalidad o fecha.</p>
                    <button
                      className="light"
                      onClick={() => {
                        C("");
                        K("");
                        F("");
                        D(date(1));
                        setWeek(0);
                      }}
                    >
                      Ver mañana
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          <section id="como">
            <h2>Cómo funciona</h2>
            <div className="grid">
              {[
                [
                  Search,
                  "Elige una cancha",
                  "Busca por ciudad, fecha y modalidad.",
                ],
                [
                  CalendarDays,
                  "Separa tu horario",
                  "Indica tu nombre y celular para solicitar el turno.",
                ],
                [
                  MessageCircle,
                  "Consulta tu reserva",
                  "Si la sede usa WhatsApp, pulsa Enviar. Consulta el estado en tu comprobante.",
                ],
              ].map(([Icon, title, desc]: any) => (
                <div key={title}>
                  <Icon />
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </section>
          <footer className="row">
            <Logo />
            <a href="/login">Acceso para propietarios →</a>
          </footer>
        </div>
      </main>
      {court && (
        <Modal
          title={hour === undefined ? court.name : "Revisa tu reserva"}
          close={() => S(undefined)}
        >
          {hour === undefined ? (
            <>
              <p>
                {court.kind} · {court.surface} · {venue(court).duration * 60}{" "}
                min
              </p>
              <a className="link" href={"/" + venue(court).path}>
                {venue(court).name} · {venue(court).city} ↗
              </a>
              {dateField}
              <div className="times">
                {err
                  ? "No pudimos cargar los horarios."
                  : !busy
                    ? "Consultando…"
                    : available(court).length
                      ? available(court).map((h) => (
                          <button
                            className={hour === h ? "" : "light"}
                            key={h}
                            onClick={() => H(h)}
                          >
                            {time(h)}
                            <small>
                              {money(
                                turnPrice(court, day, h, venue(court).duration),
                              )}
                            </small>
                          </button>
                        ))
                      : "No quedan horarios para esta fecha. Elige otro día."}
              </div>
            </>
          ) : (
            <button className="link change" onClick={() => H(undefined)}>
              ← Cambiar horario
            </button>
          )}{" "}
          {hour !== undefined &&
            (!busy || err ? (
              <p role="status">
                {err ? "No pudimos actualizar los turnos." : "Verificando…"}
              </p>
            ) : available(court).includes(hour) ? (
              <Form op="book">
                <input
                  type="hidden"
                  name="duration"
                  value={venue(court).duration}
                />
                <input type="hidden" name="court" value={court.id} />
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="hour" value={hour} />
                <input
                  type="hidden"
                  name="amount"
                  value={turnPrice(court, day, hour, venue(court).duration)}
                />
                <div className="summary">
                  <b>
                    {court.name} · {court.kind}
                  </b>
                  <div>
                    {venue(court).address}, {venue(court).city}
                  </div>
                  <div>
                    {new Date(day + "T12:00Z").toLocaleDateString("es-CO", {
                      dateStyle: "full",
                      timeZone: "America/Bogota",
                    })}
                  </div>
                  <div>
                    {time(hour)} – {time(hour + venue(court).duration)} ·{" "}
                    {venue(court).duration * 60} min
                  </div>
                  <div className="row">
                    <b>Total</b>
                    <strong>
                      {money(
                        turnPrice(court, day, hour, venue(court).duration),
                      )}{" "}
                      COP
                    </strong>
                  </div>
                </div>
                <Customer />
                <label className="check">
                  <input required type="checkbox" />
                  Acepto compartir mis datos con la sede para gestionar la
                  reserva. La sede tiene hasta {venue(court).hold_minutes}{" "}
                  minutos para confirmar, sin superar la hora de inicio.
                </label>
                <Submit>Solicitar reserva</Submit>
              </Form>
            ) : (
              <p>Ese horario ya no está disponible.</p>
            ))}
        </Modal>
      )}
    </>
  );
}
