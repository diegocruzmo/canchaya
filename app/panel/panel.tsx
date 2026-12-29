"use client";
import { Records, EditBooking, BookingTools, type Operation } from "./records";
import { Courts, CourtPhoto } from "./courts";
import { OwnerOverview } from "./overview";
import { Agenda, DayTools, prettyDate } from "./agenda";
import { VenueSettings } from "./settings";
import { Alerts } from "./alerts";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Goal,
  Settings,
  Copy,
  ExternalLink,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  date,
  type Overview,
  days,
  time,
  money,
  turnPrice,
  type Venue,
  type Booking,
  type Court,
  type CourtReport,
  type Rule,
} from "../../lib/domain";
import { Form, Customer, Modal, Submit } from "../ui";
export default function Panel({
  reports,
  overview,
  account,
  venues,
  slug,
  courts,
  bookings,
  day,
}: {
  reports: Record<string, CourtReport>;
  account: string;
  overview?: Overview;
  venues: Venue[];
  slug: string;
  courts: Court[];
  bookings: Booking[];
  day: string;
}) {
  const [modal, M] = useState(""),
    [court, C] = useState<Court>(),
    [hour, H] = useState(0);
  const v = venues.find((v) => v.slug === slug);
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    const timer = setInterval(refresh, 12000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);
  const today = bookings.filter((b) => b.day === day);
  const pending = bookings.filter((b) => b.status === "Pendiente");

  const view = useSearchParams().get("view") || "Resumen";
  const section = [
    "Resumen",
    "Agenda",
    "Reservas",
    "Canchas",
    "Configuración",
  ].includes(view)
    ? view
    : "Resumen";
  const menu = [
    ["Resumen", LayoutDashboard],
    ["Agenda", CalendarDays],
    ["Reservas", ClipboardList],
    ["Canchas", Goal],
    ["Configuración", Settings],
  ] as const;
  const [copied, setCopied] = useState("");
  const [editing, edit] = useState<{ b: Booking; mode: Operation }>();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const manage = (b: Booking, mode: Operation) => {
    M("");
    inspect("");
    edit({ b, mode });
  };
  const route = (view: string, s = slug, d = day) =>
    "/panel?slug=" + s + "&day=" + d + "&view=" + encodeURIComponent(view);

  const [inspection, inspect] = useState("");
  const record = today.find((b) => b.id === inspection);
  const close = () => {
    M("");
    inspect("");
  };
  const updated = () => {
    edit(undefined);
    close();
    router.refresh();
  };
  const gridProps = {
    day,
    change: (d: string) => go(slug, d),
    courts,
    today,
    create: (c: Court, h: number) => {
      C(c);
      H(h);
      M("Reserva manual");
    },
    inspect: (id: string) => {
      inspect(id);
      M("Detalle del turno");
    },
  };

  const go = (s: string, d: string) => router.push(route(section, s, d));
  function action(b: Booking, status: string, title: string) {
    if (status === "Cancelada")
      return (
        <button
          className="light"
          onClick={() =>
            manage(
              b,
              b.status === "Bloqueada"
                ? "Desbloquear"
                : b.status === "Pendiente"
                  ? "Rechazar"
                  : "Cancelar",
            )
          }
        >
          {title}
        </button>
      );
    return (
      <Form
        op="status"
        done={() => {
          updated();
          setNotice(b.code + " · Reserva confirmada");
        }}
      >
        <input type="hidden" name="revision" value={b.revision} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="id" value={b.id} />
        <input type="hidden" name="status" value={status} />
        <button>{title}</button>
      </Form>
    );
  }
  return (
    <>
      <div className="workspace">
        <aside>
          <small>ESTABLECIMIENTO</small>
          {v && (
            <select
              aria-label="Sede"
              value={slug}
              onChange={(e) => go(e.target.value, day)}
            >
              {venues.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                  {a.active ? "" : " (oculta)"}
                </option>
              ))}
            </select>
          )}
          <nav aria-label="Panel del propietario" className="sections">
            {menu.map(([name, Icon]) => (
              <Link
                key={name}
                href={route(name)}
                aria-label={name}
                aria-current={section === name ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{name}</span>
                {name === "Configuración" && (
                  <span className="shortLabel">Ajustes</span>
                )}
                {name === "Reservas" && pending.length > 0 && (
                  <b>{pending.length}</b>
                )}
              </Link>
            ))}
          </nav>
          <Alerts
            key={slug}
            account={account}
            pending={pending}
            slug={slug}
            link={route("Reservas")}
          />
          <button
            className="newVenue"
            aria-label="Nueva sede"
            onClick={() => M("Nueva sede")}
          >
            + <span>Nueva sede</span>
          </button>
        </aside>
        <div className="desk">
          {!v ? (
            <div className="box">
              <h2>Configura tu primera sede</h2>
              <p>
                Agrega tu dirección, WhatsApp y horarios para recibir reservas.
              </p>
              <button onClick={() => M("Nueva sede")}>Crear sede</button>
            </div>
          ) : (
            <>
              <div className="row">
                <h2>{section}</h2>
                {v.active && section !== "Agenda" && (
                  <div className="row">
                    <a
                      className="link"
                      href={"/" + v.path}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={16} />
                      Página pública
                    </a>
                    <button
                      className="light"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            location.origin + "/" + v.path,
                          );
                          setCopied("Enlace copiado");
                          setTimeout(() => setCopied(""), 2500);
                        } catch {
                          setCopied(location.origin + "/" + v.path);
                        }
                      }}
                    >
                      <Copy size={16} />
                      {copied || "Copiar enlace"}
                    </button>
                  </div>
                )}
              </div>
              {section === "Configuración" && (
                <VenueSettings
                  key={slug}
                  v={v}
                  saved={() => {
                    setNotice("Configuración guardada");
                    router.refresh();
                  }}
                />
              )}
              {["Resumen", "Agenda", "Reservas"].includes(section) && (
                <DayTools
                  day={day}
                  change={gridProps.change}
                  create={() => M("Reserva o bloqueo")}
                />
              )}
              {section === "Resumen" && overview && (
                <OwnerOverview
                  {...{ overview, day, pending, courts, action }}
                  selectDay={gridProps.change}
                  agenda={route("Agenda")}
                  matchLink={(m) => route("Reservas", slug, m.day) + "#" + m.id}
                />
              )}
              {section === "Agenda" && (
                <Agenda key={slug} venue={v} {...gridProps} />
              )}{" "}
              {section === "Reservas" && (
                <Records
                  key={slug + day}
                  venue={v}
                  {...{ bookings, courts, manage, action }}
                />
              )}
              {section === "Canchas" && (
                <Courts
                  key={slug}
                  {...{ courts, reports, day }}
                  change={gridProps.change}
                  edit={(c) => {
                    C(c);
                    M(c ? "Editar cancha" : "Nueva cancha");
                  }}
                  done={(message) => {
                    setNotice(message);
                    updated();
                  }}
                />
              )}{" "}
            </>
          )}
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {editing && v && (
        <Modal
          title={
            editing.mode === "Historial"
              ? "Historial de reserva"
              : editing.mode === "Reprogramar"
                ? "Reprogramar reserva"
                : "¿" + editing.mode + " el turno?"
          }
          close={() => edit(undefined)}
        >
          <EditBooking
            {...editing}
            venue={v}
            courts={courts}
            close={() => edit(undefined)}
            done={(d) => {
              setNotice(
                editing.b.code +
                  " · " +
                  (d
                    ? "Turno reprogramado"
                    : editing.mode === "Desbloquear"
                      ? "Turno liberado"
                      : editing.mode === "Rechazar"
                        ? "Solicitud rechazada"
                        : "Reserva cancelada"),
              );
              updated();
              if (d && day !== d) go(slug, d);
            }}
          />
        </Modal>
      )}
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Reserva o bloqueo" && v ? (
            <Agenda venue={v} {...gridProps} picker />
          ) : modal === "Detalle del turno" ? (
            record ? (
              <>
                <div className="summary">
                  <strong>
                    {record.code} · {record.customer}
                  </strong>
                  <div>{courts.find((c) => c.id === record.court)?.name}</div>
                  <div>
                    {prettyDate(day)} · {time(record.hour)} –{" "}
                    {time(record.hour + record.duration)}
                  </div>
                  <div>
                    {record.status} · {money(record.amount)}
                  </div>
                </div>
                {record.phone && (
                  <a
                    className="link"
                    href={"https://wa.me/57" + record.phone}
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp · {record.phone} ↗
                  </a>
                )}
                <BookingTools b={record} manage={manage} action={action} />
              </>
            ) : (
              <p>El turno cambió. Consulta de nuevo la agenda.</p>
            )
          ) : modal.includes("sede") ? (
            <VenueEditor />
          ) : modal.includes("cancha") ? (
            <CourtEditor
              {...{ court, slug }}
              done={() => {
                setNotice(court ? "Cancha actualizada" : "Cancha creada");
                updated();
              }}
            />
          ) : (
            court && (
              <>
                <p>
                  {court.name} · {prettyDate(day)} · {time(hour)} –{" "}
                  {time(hour + (v?.duration ?? 1))} ·{" "}
                  {money(turnPrice(court, day, hour, v?.duration ?? 1))}
                </p>
                <button
                  className="light"
                  onClick={() =>
                    M(
                      modal === "Bloquear horario"
                        ? "Reserva manual"
                        : "Bloquear horario",
                    )
                  }
                >
                  {modal === "Bloquear horario"
                    ? "Crear reserva"
                    : "Cambiar a bloqueo"}
                </button>
                <Form
                  done={updated}
                  op={modal === "Bloquear horario" ? "block" : "manual"}
                >
                  <input type="hidden" name="court" value={court.id} />
                  <input type="hidden" name="day" value={day} />
                  <input type="hidden" name="hour" value={hour} />
                  <input type="hidden" name="duration" value={v?.duration} />
                  {modal === "Reserva manual" && <Customer />}
                  <Submit>
                    {modal === "Reserva manual"
                      ? "Confirmar reserva"
                      : "Bloquear"}
                  </Submit>
                </Form>
              </>
            )
          )}
        </Modal>
      )}
    </>
  );
}
function VenueEditor() {
  const [hours, set] = useState<number[][]>(Array(7).fill([6, 24]));
  return (
    <Form op="venue">
      <label>
        Nombre
        <input name="name" required />
      </label>
      <label>
        Enlace público (minúsculas y guiones)
        <input
          name="slug"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          minLength={3}

          required
        />
      </label>
      <label>
        Ciudad
        <input name="city" required />
      </label>
      <label>
        Dirección
        <input name="address" required />
      </label>
      <label>
        WhatsApp (+57)
        <input
          name="phone"
          type="tel"
          required
          pattern="3[0-9]{9}"
          placeholder="3001234567"
        />
      </label>
      <label className="check">
        <input name="active" type="checkbox" defaultChecked />
        Publicar sede
      </label>
      <h3>Apertura y cierre</h3>
      <p>Usa 0 a 0 para cerrar y 24 para medianoche.</p>
      <input type="hidden" name="hours" value={JSON.stringify(hours)} />
      {days.map((d, i) => (
        <div key={d} className="row interval">
          {d}
          {[0, 1].map((j) => (
            <input
              aria-label={d + (j ? " cierre" : " apertura")}
              key={j}
              type="number"
              min={0}
              max={j ? 24 : 23}
              required
              value={hours[i][j]}
              onChange={(e) =>
                set(
                  hours.map((pair, k) =>
                    k === i
                      ? pair.map((n, l) => (l === j ? +e.target.value : n))
                      : pair,
                  ),
                )
              }
            />
          ))}
        </div>
      ))}
      <Submit>Guardar sede</Submit>
    </Form>
  );
}
function CourtEditor({
  court: c,
  slug,
  done,
}: {
  court?: Court;
  slug: string;
  done: () => void;
}) {
  const [rules, set] = useState<Rule[]>(c?.rules ?? []);
  return (
    <Form op="court" done={done}>
      <input type="hidden" name="version" value={c?.version ?? 1} />
      <CourtPhoto court={c} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label>
        Nombre
        <input name="name" required defaultValue={c?.name} />
      </label>
      <label>
        Modalidad
        <input
          required
          name="kind"
          list="types"
          defaultValue={c?.kind ?? "Fútbol 5"}
        />
        <datalist id="types">
          {[5, 6, 7, 8, 9, 11].map((n) => (
            <option key={n}>Fútbol {n}</option>
          ))}
        </datalist>
      </label>
      <label>
        Superficie
        <input
          name="surface"
          required
          defaultValue={c?.surface ?? "Sintética"}
        />
      </label>

      <label>
        Precio base por hora (COP)
        <input
          required
          type="number"
          min={1}
          name="price"
          defaultValue={c?.price}
        />
      </label>
      {!c && (
        <label className="check">
          <input type="checkbox" name="active" defaultChecked />
          Publicar cancha al crearla
        </label>
      )}
      <h3>Tarifas especiales</h3>
      <p>Se aplica la primera regla que coincida.</p>
      <input type="hidden" name="rules" value={JSON.stringify(rules)} />
      {rules.map((r, i) => {
        const change = (key: string, value: number) =>
          set(rules.map((a, j) => (j === i ? { ...a, [key]: value } : a)));
        return (
          <div className="box" key={i}>
            <select
              aria-label="Día"
              value={r.day}
              onChange={(e) => change("day", +e.target.value)}
            >
              <option value={-1}>Todos los días</option>
              {days.map((d, j) => (
                <option key={d} value={j}>
                  {d}
                </option>
              ))}
            </select>
            <div className="row">
              {(["start", "end", "price"] as const).map((k, j) => (
                <label key={k}>
                  {["Desde", "Hasta", "COP"][j]}
                  <input
                    type="number"
                    required
                    min={j === 2 ? 1 : 0}
                    max={j === 2 ? 100000000 : 24}
                    value={r[k]}
                    onChange={(e) => change(k, +e.target.value)}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="link"
              onClick={() => set(rules.filter((_, j) => i !== j))}
            >
              Quitar
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="light"
        onClick={() =>
          set([...rules, { day: -1, start: 18, end: 24, price: 120000 }])
        }
      >
        + Tarifa
      </button>
      <Submit>Guardar cancha</Submit>
    </Form>
  );
}
