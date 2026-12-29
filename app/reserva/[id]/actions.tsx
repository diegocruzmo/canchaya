"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Timer, Share2 } from "lucide-react";
import { Form, Submit } from "../../ui";
export function TicketActions({
  revision,
  id,
  status,
  expires,
  start,
  href,
  demo,
  share,
}: {
  revision: number;
  id: string;
  status: string;
  expires: number;
  start: number;
  href: string | null;
  demo: boolean;
  share: string;
}) {
  const [now, setNow] = useState<number>(),
    [cancel, setCancel] = useState(false);
  const router = useRouter(),
    pending = status === "Pendiente";
  useEffect(() => {
    if (!pending && status !== "Confirmada") return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const refresh = setInterval(() => router.refresh(), 20000);
    const expiry = pending
      ? setTimeout(
          () => router.refresh(),
          Math.max(0, expires - Date.now() + 500),
        )
      : undefined;
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
      clearTimeout(expiry);
    };
  }, [router, status, pending, expires]);
  const seconds = now ? Math.max(0, Math.ceil((expires - now) / 1000)) : null;
  if (!pending && status !== "Confirmada")
    return <p>Este turno ya no está reservado. Puedes elegir otro horario.</p>;
  if (now && now >= start) return <p>El horario de inicio ya pasó.</p>;
  if (pending && seconds === 0)
    return <p role="status">El plazo terminó. Verificando el estado…</p>;
  return (
    <>
      {pending ? (
        <>
          <div className="count">
            <Timer size={18} />
            Tiempo para confirmar{" "}
            <b>
              {seconds === null
                ? "…"
                : Math.floor(seconds / 60) +
                  ":" +
                  String(seconds % 60).padStart(2, "0")}
            </b>
          </div>
          <p>
            {href
              ? "Abre WhatsApp y pulsa Enviar. "
              : "La solicitud ya está en el panel de la sede. "}
            La sede debe confirmar antes de que termine el plazo.
          </p>
          {demo && <p>Demo · Elige un contacto de prueba.</p>}
          {href && (
            <a
              className="btn wide"
              href={href}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle />
              Abrir WhatsApp
            </a>
          )}
        </>
      ) : (
        <a
          className="btn wide"
          target="_blank"
          rel="noreferrer"
          href={"https://wa.me/?text=" + encodeURIComponent(share)}
        >
          <Share2 size={18} />
          Compartir partido
        </a>
      )}
      <p>Guarda este enlace privado para consultar tu reserva.</p>
      <button className="link danger" onClick={() => setCancel(!cancel)}>
        {cancel ? "Conservar reserva" : "Cancelar reserva"}
      </button>
      {cancel && (
        <Form op="cancelPlayer" key={revision}>
          <input type="hidden" name="revision" value={revision} />
          <p>
            Al cancelar, otra persona podrá reservar este horario. Esta acción
            no se puede deshacer.
          </p>
          <label>
            Motivo (opcional)
            <input
              name="reason"
              maxLength={250}
              placeholder="Cambio de planes"
            />
          </label>
          <input type="hidden" name="id" value={id} />
          <label>
            Confirma tu celular para liberar el turno
            <input
              name="phone"
              type="tel"
              required
              pattern="3[0-9]{9}"
              placeholder="3001234567"
            />
          </label>
          <Submit>Confirmar cancelación</Submit>
        </Form>
      )}
    </>
  );
}
