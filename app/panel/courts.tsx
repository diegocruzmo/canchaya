import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ChartNoAxesCombined,
  ChevronDown,
  Copy,
  Maximize2,
  Pencil,
  TriangleAlert,
  UsersRound,
  Wrench,
  EyeOff,
  CheckCircle2,
  ImagePlus,
} from "lucide-react";
import {
  courtState,
  days,
  weekday,
  money,
  occupancyLabel,
  type Court,
  type CourtState,
  type CourtReport,
} from "../../lib/domain";
import { Form, Modal, Submit } from "../ui";
import { DayTools, prettyDate } from "./agenda";

type Intent = "Estado" | "Estadísticas" | "Duplicar" | "Fotografía";
type Props = {
  courts: Court[];
  reports: Record<string, CourtReport>;
  day: string;
  change: (day: string) => void;
  edit: (c?: Court) => void;
  done: (message: string) => void;
};
const states = ["Activa", "En mantenimiento", "Inactiva"] as const;

function FutureWarning({ report, c }: { report: CourtReport; c: Court }) {
  if (!report.upcoming) return null;
  return (
    <Link
      className="courtWarning"
      href={"/panel?view=Reservas&slug=" + c.venue + "&day=" + report.firstDay}
    >
      <TriangleAlert size={16} />
      <span>
        {report.upcoming}{" "}
        {report.upcoming === 1 ? "reserva vigente" : "reservas vigentes"} ·
        Revisar turnos →
      </span>
    </Link>
  );
}
function StateForm({
  c,
  report,
  done,
}: {
  c: Court;
  report: CourtReport;
  done: Props["done"];
}) {
  const [state, set] = useState<CourtState>(courtState(c));
  return (
    <Form op="courtState" done={() => done(c.name + " · " + state)}>
      <Identity c={c} />
      <p>
        {c.name} · {c.kind}
      </p>
      {states.map((s, i) => {
        const Icon = [CheckCircle2, Wrench, EyeOff][i];
        return (
          <label className="stateChoice" key={s}>
            <Icon size={22} />
            <span>
              <b>{s}</b>
              <small>
                {
                  [
                    "Acepta reservas si la sede está publicada.",
                    "Oculta la cancha hasta que finalices el mantenimiento.",
                    "Retira la cancha del catálogo. Conserva su configuración.",
                  ][i]
                }
              </small>
            </span>
            <input
              type="radio"
              name="state"
              checked={state === s}
              onChange={() => set(s)}
              value={s}
            />
          </label>
        );
      })}
      {state !== "Activa" && (
        <>
          <FutureWarning report={report} c={c} />
          <p>
            Las reservas existentes se conservan. Puedes reprogramarlas o
            cancelarlas desde la agenda.
          </p>
        </>
      )}
      {state !== courtState(c) && <Submit>Guardar estado</Submit>}
    </Form>
  );
}
function Identity({ c }: { c: Court }) {
  return (
    <>
      <input type="hidden" name="slug" value={c.venue} />
      <input type="hidden" name="id" value={c.id} />
      <input type="hidden" name="version" value={c.version} />
    </>
  );
}
function Statistics({
  report,
  c,
  day,
  change,
}: {
  report: CourtReport;
  c: Court;
  day: string;
  change: Props["change"];
}) {
  const { week } = report;
  const capacity = week.reduce((n, d) => n + d.capacity, 0),
    occupied = week.reduce((n, d) => n + d.occupied, 0);
  const total = week.reduce((n, d) => n + d.revenue, 0);
  const confirmed = week.reduce((n, d) => n + d.confirmed, 0);
  const [cash, toggle] = useState(false);
  const peak = Math.max(1, ...week.map((d) => d.revenue));
  return (
    <div className="courtReport">
      <p>
        {c.name} · {c.kind}
      </p>
      <div className="summary">
        <small>
          {prettyDate(week[0].day)} – {prettyDate(week[6].day)}
        </small>
        <div className="row">
          Ingresos proyectados <strong>{money(total)} COP</strong>
        </div>
        <div className="row">
          Confirmadas <b>{confirmed}</b>
        </div>
        <div className="row">
          Ocupación semanal{" "}
          <b>{occupancyLabel(capacity ? (100 * occupied) / capacity : null)}</b>
        </div>
      </div>
      <div className="switchGraph">
        <button aria-pressed={!cash} onClick={() => toggle(false)}>
          Ocupación
        </button>
        <button aria-pressed={cash} onClick={() => toggle(true)}>
          Ingresos
        </button>
      </div>
      {week.map((d) => (
        <button
          className="dayStat"
          key={d.day}
          aria-pressed={d.day === day}
          onClick={() => change(d.day)}
        >
          <span>
            {days[weekday(d.day)].slice(0, 3)} {Number(d.day.slice(-2))}
          </span>
          <span className="courtBar">
            <i
              style={{
                width:
                  (cash ? (100 * d.revenue) / peak : (d.occupancy ?? 0)) + "%",
              }}
            />
          </span>
          <b>{cash ? money(d.revenue) : occupancyLabel(d.occupancy)}</b>
        </button>
      ))}
      <p>
        Los ingresos suman reservas confirmadas. La ocupación usa los horarios y
        el estado actuales, descontando bloqueos. Elige un día para consultar
        sus cifras.
      </p>
    </div>
  );
}
export function CourtPhoto({ court }: { court?: Court }) {
  const [file, pick] = useState<File>();
  const [preview, show] = useState("");
  useEffect(() => {
    if (!file) {
      show("");
      return;
    }
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <label className="choosePhoto">
      {(preview || court?.photo) && (
        <img src={preview || court?.photo} alt="Vista previa de la cancha" />
      )}
      <span>
        <ImagePlus size={17} />
        {court ? "Cambiar foto" : "Subir foto"} · JPG, PNG o WebP hasta 2 MB
      </span>
      <input
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const next = e.target.files?.[0];
          e.target.setCustomValidity(
            next && next.size > 2000000 ? "Elige una foto de hasta 2 MB." : "",
          );
          pick(next);
        }}
      />
    </label>
  );
}
export function Courts({ courts, reports, day, change, edit, done }: Props) {
  const [dialog, open] = useState<{ c: Court; mode: Intent }>();
  const close = () => open(undefined);
  const finish = (s: string) => {
    close();
    done(s);
  };
  const c = dialog?.c;
  return (
    <>
      <DayTools
        day={day}
        change={change}
        create={() => edit()}
        label="Nueva cancha"
      />
      <div className="courtHeading">
        <h3>Canchas y tarifas</h3>
        <span>
          {courts.filter((c) => c.active).length} de {courts.length}{" "}
          {courts.length === 1 ? "activa" : "activas"}
        </span>
      </div>
      {!courts.length && (
        <div className="box">
          <p>
            Agrega una cancha, su foto y sus tarifas para empezar a recibir
            reservas.
          </p>
          <button onClick={() => edit()}>Crear primera cancha</button>
        </div>
      )}
      <div className="courtGrid">
        {courts.map((c) => {
          const report = reports[c.id];
          const totals = report?.week.find((d) => d.day === day);
          if (!totals) return null;
          const state = courtState(c);
          const menu = (mode: Intent) => () => open({ mode, c });
          return (
            <section key={c.id} className="courtTile">
              <div className="courtImage">
                <button
                  className="enlarge"
                  aria-label={"Ampliar foto de " + c.name}
                  onClick={menu("Fotografía")}
                >
                  <img src={c.photo} alt={c.name} />
                  <Maximize2 size={18} />
                </button>
                <button
                  className="statePill"
                  data-state={state}
                  aria-label={"Cambiar estado de " + c.name + " · " + state}
                  onClick={menu("Estado")}
                >
                  {c.maintenance ? <Wrench size={15} /> : <i />}
                  {state}
                  <ChevronDown size={15} />
                </button>
              </div>
              <div className="tileContent">
                <h3>{c.name}</h3>
                <div className="courtMeta">
                  <UsersRound size={16} />
                  {c.kind} · {c.surface}
                </div>
                <div className="baseRate">
                  Tarifa base <strong>{money(c.price)} / h</strong>
                </div>
                <div className="courtProgress">
                  <span>Ocupación del día</span>
                  <b>{occupancyLabel(totals.occupancy)}</b>
                </div>
                <div className="courtBar">
                  <i style={{ width: (totals.occupancy ?? 0) + "%" }} />
                </div>
                <div className="courtNumbers">
                  <div>
                    Confirmadas<b>{totals.confirmed}</b>
                  </div>
                  <div>
                    Horas habilitadas<b>{totals.capacity}</b>
                  </div>
                  <div>
                    Proyección<b>{money(totals.revenue)}</b>
                  </div>
                </div>
                {!c.active && <FutureWarning report={report} c={c} />}
                <div className="tileButtons">
                  <button onClick={menu("Estadísticas")}>
                    <ChartNoAxesCombined size={17} />
                    Estadísticas
                  </button>
                  <button onClick={() => edit(c)}>
                    <Pencil size={16} />
                    Editar
                  </button>
                  <button onClick={menu("Duplicar")}>
                    <Copy size={16} />
                    Duplicar
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {c && dialog && reports[c.id] && (
        <Modal
          title={
            dialog.mode === "Fotografía"
              ? c.name
              : dialog.mode === "Duplicar"
                ? "Duplicar cancha"
                : dialog.mode === "Estado"
                  ? "Estado de la cancha"
                  : "Estadísticas de la cancha"
          }
          close={close}
        >
          {dialog.mode === "Fotografía" ? (
            <img src={c.photo} alt={c.name} className="courtFull" />
          ) : dialog.mode === "Estado" ? (
            <StateForm c={c} report={reports[c.id]} done={finish} />
          ) : dialog.mode === "Estadísticas" ? (
            <Statistics
              c={c}
              report={reports[c.id]}
              day={day}
              change={(d) => {
                close();
                change(d);
              }}
            />
          ) : (
            <Form
              op="duplicateCourt"
              done={() => finish("Copia creada como inactiva")}
            >
              <Identity c={c} />
              <img src={c.photo} alt={c.name} className="copyPhoto" />
              <div className="summary">
                <b>{c.name}</b>
                <div>
                  {c.kind} · {c.surface}
                </div>
                <div>
                  {money(c.price)} / h ·{" "}
                  {c.rules.length === 1
                    ? "1 tarifa especial"
                    : c.rules.length + " tarifas especiales"}
                </div>
              </div>
              <label>
                Nombre de la copia
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={90}
                  defaultValue={c.name.slice(0, 80) + " (copia)"}
                />
              </label>
              <p>
                Se copiarán la foto, la modalidad, la superficie y las tarifas.
                La nueva cancha quedará inactiva y tendrá su propia agenda
                vacía.
              </p>
              <Submit>Crear copia</Submit>
            </Form>
          )}
        </Modal>
      )}
    </>
  );
}
