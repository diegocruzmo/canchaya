import { db } from "../../../lib/db";
import { whatsapp } from "../../../lib/notifications";
import { bookingCode, money, time } from "../../../lib/domain";
import { TicketActions } from "./actions";
import { Header } from "../../ui";
import { notFound } from "next/navigation";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Receipt({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [b] =
    await db`select b.*,c.name as field,v.name as venue,v.whatsapp,v.phone as destination,v.slug,v.address,v.city,case when status='Pendiente' and expires<=now() then 'Expirada' else status end as state from bookings b join courts c on c.id=b.court join venues v on v.slug=c.venue where b.id::text=${id}`;
  if (!b || !b.expires) notFound();
  const { href } = await whatsapp.prepare(b.destination, {
    code: bookingCode(b.serial_no),
    customer: b.customer,
    phone: b.phone,
    venue: b.venue,
    court: b.field,
    day: b.day,
    hour: b.hour,
    duration: b.duration,
    amount: b.amount,
  });
  return (
    <>
      <Header />
      <div className="center box">
        <small>RESERVA · {bookingCode(b.serial_no)}</small>
        <h2>{b.state}</h2>
        <div className="summary">
          <b>{b.field === b.venue ? b.field : b.venue + " · " + b.field}</b>
          <div>
            {b.address}, {b.city}
          </div>
          <div>
            {new Date(b.day + "T12:00Z").toLocaleDateString("es-CO", {
              dateStyle: "full",
              timeZone: "America/Bogota",
            })}
          </div>
          <div>
            {time(b.hour)} – {time(b.hour + b.duration)}
          </div>
          <div className="row">
            <b>Total</b>
            <strong>{money(b.amount)} COP</strong>
          </div>
        </div>
        <TicketActions
          key={b.revision}
          revision={b.revision}
          id={id}
          status={b.state}
          expires={new Date(b.expires).getTime()}
          start={Date.parse(b.day + "T" + time(b.hour) + ":00-05:00")}
          href={b.whatsapp ? href : null}
          demo={b.whatsapp && b.destination === "570000000000"}
          share={[
            "⚽ ¡Tenemos partido!",
            b.field,
            b.address + ", " + b.city,
            b.day + " · " + time(b.hour) + " – " + time(b.hour + b.duration),
          ].join("\n")}
        />
        <p>
          <a className="link" href={"/" + b.slug}>
            Volver a la sede →
          </a>
        </p>
      </div>
    </>
  );
}
