"use client";
import { useState, useEffect, useRef } from "react";
import { X, UserRound, ArrowRight } from "lucide-react";
export function Logo() {
  return (
    <a href="/" className="logo">
      <svg width="39" height="39" viewBox="0 0 40 40" aria-hidden>
        <rect x="1" y="1" width="38" height="38" rx="12" fill="#008552" />
        <g
          transform="rotate(-28 20 20)"
          stroke="white"
          strokeWidth="1.8"
          fill="none"
        >
          <rect x="10" y="6.5" width="20" height="27" rx="3" />
          <path d="M10 20h20M16 7v4h8V7M16 33v-4h8v4" />
          <circle cx="20" cy="20" r="4" fill="#008552" />
        </g>
      </svg>
      Cancha<span>Ya</span>
    </a>
  );
}
export function Header() {
  return (
    <header>
      <div className="wrap row">
        <Logo />
        <nav>
          <a href="/#canchas">Explorar canchas</a>
          <a href="/#como">Cómo funciona</a>
        </nav>
        <a className="btn dark" href="/login">
          <UserRound size={17} /> Soy propietario
        </a>
      </div>
    </header>
  );
}
export function Form({
  op,
  children,
  done,
}: {
  op: string;
  children: React.ReactNode;
  done?: () => void;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        data.set("op", op);
        setBusy(true);
        setError("");
        try {
          const res = await fetch(
            op === "settings" ? "/api/settings" : "/api",
            { method: "POST", body: data },
          );
          const result = await res.json();
          if (!res.ok) setError(result.error);
          else if (result.path) {
            location.assign(result.path);
            return;
          } else if (done) done();
          else location.reload();
        } catch {
          setError("No se pudo conectar. Revisa tu conexión.");
        }
        setBusy(false);
      }}
    >
      <fieldset disabled={busy} aria-busy={busy}>
        {children}
      </fieldset>
      {busy && (
        <p role="status" className="loading">
          Procesando…
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button className="small" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Customer() {
  return (
    <>
      <label>
        Nombre completo
        <input
          required
          minLength={2}
          maxLength={90}
          name="customer"
          autoComplete="name"
        />
      </label>
      <label>
        Celular en Colombia (+57)
        <input
          name="phone"
          type="tel"
          autoComplete="tel-national"
          inputMode="numeric"
          maxLength={10}
          required
          pattern="3[0-9]{9}"
          placeholder="3001234567"
        />
      </label>
    </>
  );
}
export function Submit({ children }: { children: React.ReactNode }) {
  return (
    <button className="wide">
      {children}
      <ArrowRight size={18} />
    </button>
  );
}
export function Refresh() {
  useEffect(() => {
    const t = setInterval(() => location.reload(), 60000);
    return () => clearInterval(t);
  }, []);
  return null;
}
