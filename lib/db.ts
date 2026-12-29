import postgres from "postgres";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import type { Court, Venue } from "./domain";
export const db = postgres(process.env.DATABASE_URL!, {
  ssl: "verify-full",
  prepare: false,
  max: 5,
  idle_timeout: 15,
});
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function current() {
  const token = (await cookies()).get("cy")?.value;
  if (!token) return;
  const [a] =
    await db`select a.id,a.email,a.admin from sessions s join accounts a on a.id=s.account where token=${digest(token)} and expires>now() and a.active`;
  return a;
}
export const venueFields = db`v.slug,v.name,v.address,v.city,v.hours,v.active,v.phone,v.description,v.duration,v.lead_minutes,v.horizon,v.hold_minutes,v.exceptions,v.whatsapp,v.settings_version,
 coalesce((select path from venue_paths p where p.venue=v.slug and p.custom),v.slug) as path,
 array(select kind from venue_images i where i.venue=v.slug order by kind) as images`;
export async function catalog(slug = "") {
  const venues = await db<
    Venue[]
  >`select ${venueFields} from venues v join accounts a on a.id=v.owner where a.active and v.active and (${slug}='' or v.slug=(select venue from venue_paths where path=${slug})) order by v.name desc`;
  const courts = await db<
    Court[]
  >`select id,venue,name,kind,price,rules,surface,active,maintenance,version,case when photo like 'data:%' then '/foto/'||id else photo end photo from courts where active and venue=any(${venues.map((v) => v.slug)}::text[]) order by length(name),price`;
  return { venues, courts };
}
export async function taken(day: string) {
  return await db<
    { court: string; hour: number }[]
  >`select court,generate_series(hour,hour+duration-1) as hour from bookings where day=${day} and (status in ('Confirmada','Bloqueada') or (status='Pendiente' and expires>now()))`;
}
