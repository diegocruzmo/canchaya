"use client";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Images,
  CalendarClock,
  Timer,
  Bell,
  Globe,
  ShieldCheck,
  Volume2,
  Download,
  Save,
  Trash2,
  Plus,
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { days, date, time, brandUrl, type Venue } from "../../lib/domain";
import { Form } from "../ui";

const menu = [
  [
    "general",
    "Información general",
    Building2,
    "Estos datos se muestran a los jugadores en tu página.",
  ],
  [
    "identity",
    "Identidad visual",
    Images,
    "Personaliza la página de tu sede con imágenes JPG, PNG o WebP de hasta 3 MB.",
  ],
  [
    "hours",
    "Horarios",
    CalendarClock,
    "Hora de Colombia. Las fechas especiales tienen prioridad sobre la semana habitual.",
  ],
  [
    "rules",
    "Reservas",
    Timer,
    "Aplica a nuevas reservas y reprogramaciones en todas las canchas de esta sede.",
  ],
  [
    "notifications",
    "Notificaciones",
    Bell,
    "Elige cómo recibir las solicitudes de los jugadores.",
  ],
  [
    "public",
    "Página pública",
    Globe,
    "Publica tu sede y comparte el enlace de reservas.",
  ],
  [
    "security",
    "Seguridad",
    ShieldCheck,
    "La contraseña es de tu cuenta y sirve para todas tus sedes. Al cambiarla se cerrarán todas tus sesiones.",
  ],
] as const;
export function VenueSettings({ v, saved }: { v: Venue; saved: () => void }) {
  const [index, select] = useState(0);
  const [category, title, Icon, help] = menu[index];
  const [draft, keep] = useState<Venue>();
  const dirty = useRef(false);
  function switchTo(i: number) {
    if (
      index === i ||
      (dirty.current && !confirm("¿Descartar los cambios sin guardar?"))
    )
      return;
    dirty.current = false;
    keep(undefined);
    select(i);
  }
  return (
    <div className="prefs">
      <div className="prefsMenu">
        <div className="prefsName">
          {v.images.includes("logo") && (
            <img src={brandUrl(v, "logo")} alt="" />
          )}
          <div>
            <strong>{v.name}</strong>
            <small>
              {v.active ? "Publicada" : "Sin publicar"} · {v.city}
            </small>
          </div>
        </div>
        <select
          className="prefsSelect"
          aria-label="Categoría de configuración"
          value={index}
          onChange={(e) => switchTo(+e.target.value)}
        >
          {menu.map(([id, label], i) => (
            <option key={id} value={i}>
              {label}
            </option>
          ))}
        </select>
        <div role="group" aria-label="Categorías de configuración">
          {menu.map(([id, label, Symbol], i) => (
            <button
              key={id}
              aria-pressed={index === i}
              onClick={() => switchTo(i)}
            >
              <Symbol size={18} />
              {label}
            </button>
          ))}
        </div>
      </div>
      <section
        className="prefsBody"
        key={category}
        onClick={(e) => {
          if ((e.target as Element).closest(".prefsTime button")) {
            dirty.current = true;
            keep(draft ?? v);
          }
        }}
        onChange={() => {
          dirty.current = true;
          keep(draft ?? v);
        }}
      >
        <h3>
          <Icon size={23} />
          {title}
        </h3>
        <p>{help}</p>
        <Editor
          key={(draft ?? v).settings_version}
          v={draft ?? v}
          category={category}
          done={() => {
            dirty.current = false;
            keep(undefined);
            saved();
          }}
        />
      </section>
    </div>
  );
}
function Editor({
  v,
  category,
  done,
}: {
  v: Venue;
  category: string;
  done: () => void;
}) {
  const [kind, pick] = useState("logo");
  const [file, setFile] = useState<File>();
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
  const hidden = (
    <>
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="slug" value={v.slug} />
      <input type="hidden" name="version" value={v.settings_version} />
      <input type="hidden" name="kind" value={kind} />
    </>
  );
  const image = v.images.includes(kind) ? brandUrl(v, kind) : "";
  return (
    <>
      <Form op="settings" done={done}>
        {hidden}
        {category === "general" && (
          <>
            <label>
              Nombre del establecimiento
              <input
                required
                minLength={2}
                maxLength={90}
                name="name"
                defaultValue={v.name}
              />
            </label>
            <div className="prefsPair">
              <label>
                Ciudad
                <input
                  name="city"
                  required
                  minLength={2}
                  maxLength={90}
                  defaultValue={v.city}
                />
              </label>
              <label>
                Dirección
                <input
                  name="address"
                  required
                  minLength={2}
                  maxLength={90}
                  defaultValue={v.address}
                />
              </label>
            </div>
            <label>
              Descripción para los jugadores
              <textarea
                name="description"
                defaultValue={v.description}
                maxLength={400}
                rows={4}
                placeholder="Cuéntales cómo llegar, dónde parquear o qué servicios ofreces."
              />
            </label>
            <small>Hasta 400 caracteres</small>
          </>
        )}
        {category === "identity" && (
          <>
            <label>
              Imagen que quieres editar
              <select
                value={kind}
                onChange={(e) => {
                  pick(e.target.value);
                  setFile(undefined);
                }}
              >
                {["logo", "cover", "photo1", "photo2", "photo3"].map((k, i) => (
                  <option key={k} value={k}>
                    {
                      [
                        "Logo",
                        "Portada",
                        "Galería · Foto 1",
                        "Galería · Foto 2",
                        "Galería · Foto 3",
                      ][i]
                    }
                    {v.images.includes(k) ? " · Guardada" : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="prefsPreview">
              {preview || image ? (
                <img alt="Vista previa" src={preview || image} />
              ) : (
                <Images size={44} />
              )}
            </div>
            <label>
              Selecciona un archivo
              <input
                key={kind}
                type="file"
                name="image"
                required
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
          </>
        )}
        {category === "hours" && <Hours v={v} />}
        {category === "rules" && (
          <>
            <label>
              Duración del turno
              <select name="duration" defaultValue={v.duration}>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n * 60} minutos
                  </option>
                ))}
              </select>
            </label>
            <small>
              Se suman las tarifas de cada hora del turno. Las reservas
              existentes conservan su horario y precio.
            </small>
            <div className="prefsPair">
              <label>
                Anticipación mínima (min)
                <input
                  type="number"
                  name="lead_minutes"
                  min={0}
                  max={10080}
                  required
                  defaultValue={v.lead_minutes}
                />
              </label>
              <label>
                Hasta cuántos días antes
                <input
                  type="number"
                  name="horizon"
                  min={1}
                  max={90}
                  required
                  defaultValue={v.horizon}
                />
              </label>
            </div>
            <label>
              Tiempo para confirmar (min)
              <input
                type="number"
                name="hold_minutes"
                min={5}
                max={120}
                required
                defaultValue={v.hold_minutes}
              />
            </label>
            <small>
              Entre 5 y 120 minutos. Una solicitud pendiente vence al iniciar el
              turno si ocurre antes.
            </small>
          </>
        )}
        {category === "notifications" && (
          <>
            <label>
              WhatsApp de la sede (+57)
              <input
                type="tel"
                inputMode="numeric"
                name="phone"
                required
                maxLength={10}
                minLength={10}
                defaultValue={v.phone.slice(-10)}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="whatsapp"
                defaultChecked={v.whatsapp}
              />
              Ofrecer contacto por WhatsApp
            </label>
            <small>
              El jugador abre el enlace y envía el mensaje desde WhatsApp. Las
              solicitudes siempre llegan al panel.
            </small>
          </>
        )}
        {category === "public" && (
          <>
            <label className="check">
              <input type="checkbox" name="active" defaultChecked={v.active} />
              Publicar sede y recibir reservas
            </label>
            <label>
              Enlace personalizado
              <input
                required
                name="path"
                minLength={3}
                maxLength={60}
                defaultValue={v.path}
              />
            </label>
            <small>
              El enlace original /{v.slug} seguirá funcionando al publicar la
              sede. Si cambias el enlace personalizado, reemplaza los QR que lo
              usen.
            </small>
          </>
        )}
        {category === "security" && (
          <>
            <label>
              Contraseña actual
              <input
                type="password"
                autoComplete="current-password"
                required
                name="current"
              />
            </label>
            {["password", "repeat"].map((name, i) => (
              <label key={name}>
                {i
                  ? "Repite la contraseña"
                  : "Nueva contraseña (mínimo 12 caracteres)"}
                <input
                  type="password"
                  name={name}
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
            ))}
          </>
        )}
        <div className="prefsSave">
          <button>
            <Save size={17} />
            {category === "security" ? "Cambiar contraseña" : "Guardar cambios"}
          </button>
        </div>
      </Form>
      {category === "identity" && image && (
        <Form op="settings" done={done}>
          {hidden}
          <input type="hidden" name="remove" value="yes" />
          <button
            className="light"
            onClick={(e) => {
              if (!confirm("¿Eliminar la imagen guardada?")) e.preventDefault();
            }}
          >
            <Trash2 size={16} />
            Eliminar imagen
          </button>
        </Form>
      )}
      {category === "notifications" && (
        <>
          <h4>Alertas sonoras</h4>
          <p>Se guardan para tu cuenta y esta sede en este navegador.</p>
          <button
            className="light"
            onClick={() => window.dispatchEvent(new Event("cy:audio"))}
          >
            <Volume2 size={18} />
            Configurar y probar sonido
          </button>
        </>
      )}
      {category === "public" && v.active && <Share v={v} />}
    </>
  );
}
function Share({ v }: { v: Venue }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [url, set] = useState("");
  useEffect(() => set(location.origin + "/" + v.path), [v.path]);
  if (!url) return null;
  return (
    <div className="prefsQR">
      <QRCodeCanvas
        value={url}
        size={640}
        marginSize={4}
        ref={canvas}
        fgColor="#063d30"
      />
      <div>
        <strong>QR del enlace guardado</strong>
        <p>
          <a href={url} target="_blank" rel="noreferrer">
            {url}
          </a>
        </p>
        {["localhost", "127.0.0.1"].includes(location.hostname) && (
          <p>En desarrollo, este QR solo funciona en este equipo.</p>
        )}
        <button
          className="light"
          onClick={() => {
            const a = document.createElement("a");
            a.href = canvas.current!.toDataURL();
            a.download = v.path + ".png";
            a.click();
          }}
        >
          <Download size={17} />
          Descargar QR
        </button>
      </div>
    </div>
  );
}
function Hours({ v }: { v: Venue }) {
  const [hours, set] = useState(v.hours),
    [special, update] = useState(v.exceptions),
    [day, choose] = useState("");
  function row(
    label: string,
    [a, b]: number[],
    change: (pair: number[]) => void,
    remove?: () => void,
  ) {
    return (
      <div className="prefsTime" key={label}>
        <strong>{label}</strong>
        <label className="check">
          <input
            type="checkbox"
            checked={a === b}
            onChange={(e) => change(e.target.checked ? [0, 0] : [8, 22])}
          />
          Cerrado
        </label>
        {a !== b &&
          [a, b].map((n, i) => (
            <select
              key={i}
              aria-label={(i ? "Cierre " : "Apertura ") + label}
              value={n}
              onChange={(e) =>
                change(i ? [a, +e.target.value] : [+e.target.value, b])
              }
            >
              {Array.from({ length: 24 }, (_, j) => (
                <option key={j} value={j + i}>
                  {time(j + i)}
                </option>
              ))}
            </select>
          ))}
        {remove && (
          <button
            className="light"
            type="button"
            aria-label={"Quitar " + label}
            onClick={remove}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <input type="hidden" name="hours" value={JSON.stringify(hours)} />
      <input type="hidden" name="exceptions" value={JSON.stringify(special)} />
      {[1, 2, 3, 4, 5, 6, 0].map((i) =>
        row(days[i], hours[i], (pair) =>
          set(hours.map((p, j) => (i === j ? pair : p))),
        ),
      )}
      <h4>Fechas especiales</h4>
      <small>
        Agrega un cierre o cambia el horario de un día. Las reservas ya creadas
        se mantienen.
      </small>
      <div className="prefsPair">
        <label>
          Fecha
          <input
            type="date"
            min={date()}
            value={day}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        <button
          className="light"
          type="button"
          disabled={!day || day < date() || !!special[day]}
          onClick={() => {
            update({ ...special, [day]: [0, 0] });
            choose("");
          }}
        >
          <Plus size={16} />
          Agregar fecha
        </button>
      </div>
      {Object.keys(special)
        .sort()
        .map((d) =>
          row(
            d,
            special[d],
            (pair) => update({ ...special, [d]: pair }),
            () => {
              const copy = { ...special };
              delete copy[d];
              update(copy);
            },
          ),
        )}
    </>
  );
}
