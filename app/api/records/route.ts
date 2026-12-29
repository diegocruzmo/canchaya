import { z } from "zod";
import { current, db } from "../../../lib/db";
import { bookingCode } from "../../../lib/domain";
export async function GET(req: Request) {
  const user = await current();
  if (!user) return new Response(null, { status: 401 });
  const params = new URL(req.url).searchParams;
  const slug = params.get("slug") ?? "";
  const reply = (data: unknown) =>
    Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
  if (params.has("id")) {
    const id = z.uuid().safeParse(params.get("id"));
    if (!id.success) return new Response(null, { status: 400 });
    const history =
      await db`select h.revision,h.event,h.actor,h.reason,h.occurred,h.court_name,h.day,h.hour,h.duration,h.amount,h.status,
 case when b.status='Pendiente' and b.expires<=now() then b.expires end as expired
 from booking_history h join bookings b on b.id=h.booking join courts c on c.id=b.court join venues v on v.slug=c.venue
 where h.booking=${id.data} and v.slug=${slug} and v.owner=${user.id} order by h.revision desc`;
    if (!history.length) return new Response(null, { status: 404 });
    const latest = history[0];
    if (latest.expired && latest.status !== "Expirada")
      history.unshift({
        ...latest,
        revision: latest.revision + 1,
        event: "Expirada",
        actor: "Sistema",
        occurred: latest.expired,
        status: "Expirada",
        reason: null,
      });
    return reply(history);
  }
  const code = (params.get("code") ?? "").toUpperCase().replace(/^CY-?/, "");
  if (!/^\d{1,16}$/.test(code)) return reply([]);
  const rows =
    await db`select b.id,b.serial_no::text as serial,b.revision,b.day,b.hour,b.duration,b.customer,b.phone,b.amount,b.court,extract(epoch from b.expires)::float8*1000 as "expiresAt",
 case when b.status='Pendiente' and b.expires<=now() then 'Expirada' else b.status end as status
 from bookings b join courts c on b.court=c.id join venues v on v.slug=c.venue
 where v.owner=${user.id} and v.slug=${slug} and b.serial_no=${code}::bigint`;
  return reply(
    rows.map(({ serial, ...row }) => ({ ...row, code: bookingCode(serial) })),
  );
}
