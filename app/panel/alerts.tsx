import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Bell, BellOff, Volume2, X } from "lucide-react";
import { Modal } from "../ui";
import { time, type Booking } from "../../lib/domain";

type Pref = { enabled: boolean; volume: number };
const initial = { enabled: false, volume: 65 };

export function Alerts({
  account,
  pending,
  slug,
  link,
}: {
  account: string;
  pending: Booking[];
  slug: string;
  link: string;
}) {
  const legacy = "cy:alerts:" + account;
  const key = legacy + ":" + slug;
  useEffect(() => {
    const open = () => show(true);
    window.addEventListener("cy:audio", open);
    return () => window.removeEventListener("cy:audio", open);
  }, []);
  const [pref, set] = useState(initial);
  const [open, show] = useState(false);
  const [notice, notify] = useState<Booking>();
  const [ready, mark] = useState(false);
  const [error, warn] = useState("");
  const [tested, test] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  const previous = useRef({ slug, ids: pending.map((b) => b.id) });
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(key) || localStorage.getItem(legacy) || "null",
      );
      if (typeof saved?.enabled === "boolean" && Number.isFinite(saved.volume))
        set({
          enabled: saved.enabled,
          volume: Math.min(100, Math.max(1, saved.volume)),
        });
    } catch {
      warn("El navegador no permite leer tus preferencias.");
    }
    return () => {
      if (ctx.current) {
        ctx.current.onstatechange = null;
        void ctx.current.close();
        ctx.current = null;
      }
    };
  }, [key, legacy]);
  function save(next: Pref) {
    set(next);
    test(false);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Solo se conservará la preferencia en esta pestaña.");
    }
  }
  const activate = useCallback(async () => {
    try {
      const audio = (ctx.current ??= new AudioContext());
      audio.onstatechange = () => mark(audio.state === "running");
      if (audio.state !== "running") await audio.resume();
      mark(audio.state === "running");
      return audio;
    } catch {
      warn("No se pudo activar el audio. Revisa los permisos del navegador.");
      mark(false);
    }
  }, []);
  useEffect(() => {
    if (!pref.enabled || ready) return;
    const unlock = () => {
      void activate();
    };
    window.addEventListener("click", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [activate, pref.enabled, ready]);
  function play(audio: AudioContext, volume: number) {
    const gain = audio.createGain(),
      t = audio.currentTime;
    gain.connect(audio.destination);
    const peak = (0.22 * volume) / 100;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.012);
    gain.gain.setValueAtTime(peak, t + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.54);
    const osc = audio.createOscillator();
    osc.frequency.value = 740;
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + 0.55);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  useEffect(() => {
    const fresh =
      previous.current.slug === slug &&
      pending.find((b) => !previous.current.ids.includes(b.id));
    previous.current = { slug, ids: pending.map((b) => b.id) };
    if (fresh) {
      notify(fresh);
      if (pref.enabled && ctx.current?.state === "running")
        play(ctx.current, pref.volume);
    }
  }, [pending, pref, slug]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(undefined), 12000);
    return () => clearTimeout(t);
  }, [notice]);
  const label = !pref.enabled
    ? "Sonido desactivado"
    : ready
      ? "Sonido activado"
      : "Reactivar sonido";
  const Icon = pref.enabled ? Bell : BellOff;
  return (
    <>
      <button
        className={"audio " + (pref.enabled ? "enabled" : "")}
        aria-label={"Avisos · " + label}
        title={label}
        onClick={() => show(true)}
      >
        <Icon size={19} />
        <span>{label}</span>
        {pending.length > 0 && <b>{pending.length}</b>}
      </button>
      {notice && pending.some((b) => b.id === notice.id) && (
        <div className="toast" role="status">
          <Link onClick={() => notify(undefined)} href={link + "#" + notice.id}>
            <b>Nueva solicitud · {time(notice.hour)}</b>
            <span>{notice.customer} · Ver reserva →</span>
          </Link>
          <button aria-label="Cerrar aviso" onClick={() => notify(undefined)}>
            <X size={17} />
          </button>
        </div>
      )}
      {open && (
        <Modal title="Avisos de reservas" close={() => show(false)}>
          <p>
            Recibe avisos de la sede seleccionada mientras tengas abierto el
            panel.
          </p>
          <button
            className={"wide " + (pref.enabled ? "" : "light")}
            aria-pressed={pref.enabled}
            onClick={() => {
              if (!pref.enabled) void activate();
              save({ ...pref, enabled: !pref.enabled });
            }}
          >
            <Icon size={20} />
            {pref.enabled ? "Desactivar sonido" : "Activar sonido"}
          </button>
          <label>
            Volumen del aviso · {pref.volume}%
            <input
              type="range"
              min={1}
              max={100}
              value={pref.volume}
              onChange={(e) =>
                save({ ...pref, volume: Number(e.target.value) })
              }
            />
          </label>
          <button
            className="light wide"
            onClick={async () => {
              const audio = await activate();
              if (audio?.state === "running") {
                play(audio, pref.volume);
                test(true);
              }
            }}
          >
            <Volume2 size={18} />
            Probar sonido
          </button>
          {tested && <p role="status">Prueba reproducida al {pref.volume}%.</p>}
          {pref.enabled && !ready && (
            <p>Usa «Probar sonido» para habilitar el audio en esta pestaña.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <p>
            La preferencia se guarda en este navegador. Los avisos visuales
            siempre están activos.
          </p>
        </Modal>
      )}
    </>
  );
}
