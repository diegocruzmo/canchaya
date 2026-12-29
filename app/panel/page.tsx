import { z } from "zod";
import { current, db, venueFields } from "../../lib/db";
import { redirect } from "next/navigation";
import {
  bookingCode,
  courtWeek,
  type CourtReport,
  weekOf,
  dailyTotals,
  type Match,
  type Overview,
  date,
  type Venue,
  type Court,
  type Booking,
} from "../../lib/domain";
import { Form, Logo, Submit } from "../ui";
import "./owner.css";
import "./settings.css";
import "./courts.css";
import "./records.css";
import "./overview.css";
import Panel from "./panel";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; day?: string; view?: string }>;
}) {
  const user = await current();
  if (!user) redirect("/login");
  const params = await searchParams;
  const day =
    params.day && z.iso.date().safeParse(params.day).success
      ? params.day
      : date();
  const venues = await db<
    Venue[]
  >`select ${venueFields} from venues v where v.owner=${user.id} order by v.name`;
  const slug =
    venues.find((v) => v.slug === params.slug)?.slug ?? venues[0]?.slug ?? "";
  const courts = await db<
    Court[]
  >`select id,name,venue,price,kind,surface,rules,active,maintenance,version,case when photo like 'data:%' then '/foto/'||id||'?v='||version else photo end photo from courts where venue=${slug} order by name`;
  const records = await db<
    (Booking & { serial: string })[]
  >`select b.id,b.serial_no::text as serial,b.revision,b.day,b.hour,b.duration,b.customer,b.phone,b.amount,b.court,extract(epoch from b.expires)::float8 * 1000 as "expiresAt",case when status='Pendiente' and expires<=now() then 'Expirada' else status end as status from bookings b join courts c on c.id=b.court where c.venue=${slug} and (day=${day} or (status='Pendiente' and expires>now())) order by day,hour`;

  const bookings = records.map(({ serial, ...r }) => ({
    ...r,
    code: bookingCode(serial),
  }));
  const venue = venues.find((v) => v.slug === slug);
  let overview: Overview | undefined;
  if (
    venue &&
    !user.admin &&
    !["Agenda", "Reservas", "Canchas", "Configuración"].includes(
      params.view ?? "",
    )
  ) {
    const week = weekOf(day);
    const [usage, upcoming] = await Promise.all([
      db<
        Pick<
          Booking,
          "day" | "court" | "hour" | "duration" | "status" | "amount"
        >[]
      >`
    select b.day,b.court,b.hour,b.duration,b.status,b.amount from bookings b join courts c on c.id=b.court
    where c.venue=${slug} and b.day between ${week[0]} and ${week[6]} and b.status in ('Confirmada','Bloqueada')`,
      db<Match[]>`
    select b.id,b.day,b.hour,b.duration,b.customer,b.court,b.amount from bookings b join courts c on c.id=b.court
    where c.venue=${slug} and b.status='Confirmada' and b.day>=${date()}
    and (b.day::date + b.hour * interval '1 hour') > (now() at time zone 'America/Bogota')
    order by b.day,b.hour,c.name limit 4`,
    ]);
    overview = {
      week: week.map((d) => dailyTotals(d, venue, courts, usage)),
      upcoming,
      now: Date.now(),
    };
  }

  const reports: Record<string, CourtReport> = {};
  if (venue && !user.admin && params.view === "Canchas") {
    const week = weekOf(day);
    const [rows, upcoming] = await Promise.all([
      db<
        Pick<
          Booking,
          "day" | "court" | "hour" | "duration" | "status" | "amount"
        >[]
      >`select b.day,b.court,b.hour,b.duration,b.status,b.amount from bookings b join courts c on c.id=b.court where c.venue=${slug} and b.day between ${week[0]} and ${week[6]} and b.status in ('Confirmada','Bloqueada')`,
      db<
        { court: string; total: number; first: string }[]
      >`select b.court,count(*)::int total,min(b.day) as first from bookings b join courts c on c.id=b.court where c.venue=${slug} and (b.status='Confirmada' or (b.status='Pendiente' and b.expires>now())) and b.day>=${date()} and b.day::date + (b.hour+b.duration)*interval '1 hour' > (now() at time zone 'America/Bogota') group by b.court`,
    ]);
    for (const c of courts) {
      const next = upcoming.find((r) => r.court === c.id);
      reports[c.id] = {
        week: courtWeek(day, venue, c, rows),
        upcoming: next?.total ?? 0,
        firstDay: next?.first ?? null,
      };
    }
  }
  const accounts = user.admin
    ? await db`select id,email,active from accounts where not admin order by email`
    : [];
  return (
    <>
      <header>
        <div className="row wrap">
          <Logo />
          <span>{user.email}</span>
          <Form op="logout">
            <button className="light">Salir</button>
          </Form>
        </div>
      </header>
      <main className="wrap panel">
        {user.admin ? (
          <>
            <h2>Administración de propietarios</h2>
            <div className="box">
              <Form op="account">
                <label>
                  Correo
                  <input name="email" type="email" required />
                </label>
                <label>
                  Contraseña inicial (mínimo 12 caracteres)
                  <input
                    name="password"
                    type="password"
                    minLength={12}
                    required
                  />
                </label>
                <Submit>Crear propietario</Submit>
              </Form>
            </div>
            {accounts.map((a) => (
              <div className="row box" key={a.id}>
                {a.email}
                <Form op="toggle">
                  <input type="hidden" name="id" value={a.id} />
                  <button>{a.active ? "Suspender" : "Activar"}</button>
                </Form>
              </div>
            ))}
          </>
        ) : (
          <Panel
            overview={overview}
            reports={reports}
            account={user.id}
            {...{ venues, courts, slug, bookings, day }}
          />
        )}
      </main>
    </>
  );
}
