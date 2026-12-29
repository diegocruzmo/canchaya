import { db, current, digest, taken } from "../../lib/db";
import { hash, verify } from "../../lib/password.mjs";
import { turnPrice, slots } from "../../lib/domain";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { z } from "zod";
const daySchema = z.iso.date();
const str = z.string().trim().min(2).max(90);
const phone = z.string().regex(/^3\d{9}$/);
const price = z.coerce.number().int().min(1).max(100000000);
const revision = z.coerce.number().int().positive();
const reason = z.string().trim().max(250);
const hour = z.coerce.number().int().min(0).max(23);
const end = hour.max(24).or(z.coerce.number().int().min(24).max(24));
const range = z
  .tuple([hour, end])
  .refine(([a, b]) => a < b || (a === 0 && b === 0));
const rules = z
  .array(
    z
      .object({ day: z.number().int().min(-1).max(6), start: hour, end, price })
      .refine((r) => r.end > r.start),
  )
  .max(40);
const fail = (error: string) => Response.json({ error }, { status: 400 });
const ok = (path = "") => Response.json({ path });
export async function GET(req: Request) {
  const day = daySchema.safeParse(new URL(req.url).searchParams.get("day"));
  if (!day.success) return fail("Fecha inválida");
  return Response.json(await taken(day.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request) {
  if (
    !req.headers.get("origin") ||
    new URL(req.headers.get("origin")!).host !== req.headers.get("host")
  )
    return fail("Origen inválido");
  try {
    const f = await req.formData();
    const get = (key: string) => String(f.get(key) ?? "");
    const op = get("op");
    if (op === "reschedule" && !get("hour"))
      return fail("Selecciona una hora.");
    const jar = await cookies();
    if (op === "logout") {
      await db`delete from sessions where token=${digest(jar.get("cy")?.value ?? "")}`;
      jar.delete("cy");
      return ok("/");
    }
    if (op === "login" || op === "book" || op === "cancelPlayer") {
      const key = digest(
        op +
          (req.headers.get("x-real-ip") ||
            req.headers.get("x-forwarded-for") ||
            "local"),
      );
      const [attempt] =
        await db`insert into attempts values(${key},1,now()+interval '5 minutes') on conflict(key) do update set count=case when attempts.until_at<now() then 1 else attempts.count+1 end,until_at=case when attempts.until_at<now() then excluded.until_at else attempts.until_at end returning count`;
      if (attempt.count > 15)
        return fail("Demasiados intentos. Espera cinco minutos.");
    }
    if (op === "login") {
      const [user] =
        await db`select * from accounts where email=${get("email").trim().toLowerCase()} and active`;
      if (!(await verify(get("password"), user?.password)))
        return fail("Correo o contraseña incorrectos.");
      const token = randomBytes(32).toString("hex");
      const session =
        await db`insert into sessions select ${digest(token)},id,now()+interval '7 days' from accounts where id=${user.id} and password=${user.password} and active for share`;
      if (!session.count) return fail("Inicia sesión de nuevo.");
      jar.set("cy", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.headers.get("origin")!.startsWith("https:"),
        maxAge: 604800,
        path: "/",
      });
      return ok("/panel");
    }
    if (op === "cancelPlayer") {
      const result =
        await db`update bookings set status='Cancelada',changed_by='Jugador',reason=${reason.parse(get("reason")) || null} where revision=${revision.parse(get("revision"))} and id=${z.uuid().parse(get("id"))} and phone=${phone.parse(get("phone"))} and expires is not null and ((status='Pendiente' and expires>now()) or status='Confirmada') and (day::date + hour * interval '1 hour') > (now() at time zone 'America/Bogota')`;
      return result.count
        ? ok()
        : fail(
            "Revisa el celular y actualiza la reserva. Solo puedes cancelar un turno vigente antes de que empiece.",
          );
    }
    const user = await current();
    if (op === "book" || op === "manual" || op === "block") {
      const day = daySchema.parse(get("day")),
        h = hour.parse(get("hour")),
        court = z.uuid().parse(get("court"));
      const block = op === "block",
        pub = op === "book";
      const customer = block ? "Bloqueo" : str.parse(get("customer")),
        mobile = block ? "" : phone.parse(get("phone"));
      return await db.begin(async (sql) => {
        const [c] =
          await sql`select c.price,c.rules,v.owner,v.hours,v.duration,v.lead_minutes,v.horizon,v.hold_minutes,v.exceptions from courts c join venues v on v.slug=c.venue join accounts a on a.id=v.owner where c.id=${court} and c.active and v.active and a.active for update of c,v`;
        if (
          !c ||
          (!pub && user?.id !== c.owner) ||
          !slots({ ...c, hours: c.hours }, day).includes(h)
        )
          return fail("Horario no disponible.");
        const amount = block
          ? 0
          : turnPrice({ price: c.price, rules: c.rules }, day, h, c.duration);
        if (
          (get("duration") && Number(get("duration")) !== c.duration) ||
          (pub && Number(get("amount")) !== amount)
        )
          return fail("Tarifa actualizada. Vuelve a consultar.");
        await sql`update bookings set status='Expirada',changed_by='Sistema',reason=null where court=${court} and day=${day} and status='Pendiente' and expires<=now()`;
        const [b] =
          await sql`insert into bookings(court,day,hour,duration,customer,phone,amount,status,expires) values(${court},${day},${h},${c.duration},${customer},${mobile},${amount},${pub ? "Pendiente" : block ? "Bloqueada" : "Confirmada"},${pub ? new Date(Math.min(Date.now() + c.hold_minutes * 60000, Date.parse(day + "T" + String(h).padStart(2, "0") + ":00:00-05:00"))) : null}) returning id`;
        return ok(pub ? "/reserva/" + b.id : "");
      });
    }
    if (!user) return fail("Inicia sesión de nuevo.");
    if (user.admin) {
      if (op === "account") {
        const email = z.email().parse(get("email").trim().toLowerCase());
        await db`insert into accounts(email,password) values(${email},${await hash(z.string().min(12).max(128).parse(get("password")))})`;
        return ok();
      }
      if (op === "toggle") {
        await db`update accounts set active=not active where id=${z.uuid().parse(get("id"))} and not admin`;
        return ok();
      }
    }
    const slug = z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .min(3)
      .max(60)
      .parse(get("slug"));
    if (["api", "panel", "login", "reserva", "foto"].includes(slug))
      return fail("Elige otro enlace.");
    const [venue] =
      await db`select * from venues where slug=${slug} and owner=${user.id}`;
    if (op === "venue") {
      const name = str.parse(get("name")),
        city = str.parse(get("city")),
        address = str.parse(get("address")),
        mobile = "57" + phone.parse(get("phone"));
      const hours = db.json(
        z
          .array(range)
          .length(7)
          .parse(JSON.parse(get("hours"))),
      );
      await db`insert into venues(slug,owner,name,city,address,phone,hours,active) values(${slug},${user.id},${name},${city},${address},${mobile},${hours},${get("active") === "on"})`;
      return ok("/panel?slug=" + slug);
    }
    if (!venue) return fail("Sede no disponible.");
    const changed =
      "La cancha cambió. Actualiza el panel y vuelve a intentarlo.";
    if (op === "duplicateCourt") {
      const id = z.uuid().parse(get("id")),
        version = revision.parse(get("version")),
        name = str.parse(get("name"));
      const copy =
        await db`insert into courts(venue,name,kind,surface,price,rules,photo,active,maintenance)
      select venue,${name},kind,surface,price,rules,photo,false,false from courts
      where id=${id} and venue=${slug} and version=${version} returning id`;
      return copy.count ? ok() : fail(changed);
    }
    if (op === "courtState") {
      const state = z
        .enum(["Activa", "Inactiva", "En mantenimiento"])
        .parse(get("state"));
      const saved =
        await db`update courts set active=${state === "Activa"},maintenance=${state === "En mantenimiento"},version=version+1 where venue=${slug} and id=${z.uuid().parse(get("id"))} and version=${revision.parse(get("version"))}`;
      return saved.count ? ok() : fail(changed);
    }
    if (op === "court") {
      const details = {
        name: str.parse(get("name")),
        kind: str.parse(get("kind")),
        surface: str.parse(get("surface")),
        price: price.parse(get("price")),

        rules: db.json(rules.parse(JSON.parse(get("rules")))),
      };
      const file = f.get("photo");
      let photo = "";
      if (file instanceof File && file.size) {
        if (
          file.size > 2000000 ||
          !["image/webp", "image/png", "image/jpeg"].includes(file.type)
        )
          return fail("Usa JPG, PNG o WebP de hasta 2 MB.");
        photo =
          "data:" +
          file.type +
          ";base64," +
          Buffer.from(await file.arrayBuffer()).toString("base64");
      }
      if (get("id")) {
        const saved =
          await db`update courts set ${db(details)},version=version+1,photo=coalesce(nullif(${photo},''),photo) where id=${z.uuid().parse(get("id"))} and venue=${slug} and version=${revision.parse(get("version"))}`;
        if (!saved.count) return fail(changed);
      } else
        await db`insert into courts ${db({ ...details, active: get("active") === "on", venue: slug, photo: photo || "/1.webp" })}`;
      return ok();
    }

    if (op === "reschedule") {
      const day = daySchema.parse(get("day")),
        h = hour.parse(get("hour")),
        court = z.uuid().parse(get("court")),
        id = z.uuid().parse(get("id")),
        version = revision.parse(get("revision"));
      return await db.begin(async (sql) => {
        const [target] =
          await sql`select c.price,c.rules,v.hours,v.duration,v.lead_minutes,v.horizon,v.exceptions from courts c join venues v on v.slug=c.venue where c.id=${court} and c.venue=${slug} and v.owner=${user.id} and v.active and c.active for update of c,v`;
        if (
          !target ||
          !slots({ ...target, hours: target.hours }, day).includes(h)
        )
          return fail("El nuevo turno no está disponible.");
        const amount = turnPrice(
          { price: target.price, rules: target.rules },
          day,
          h,
          target.duration,
        );
        if (
          (get("duration") && Number(get("duration")) !== target.duration) ||
          amount !== Number(get("amount"))
        )
          return fail(
            "La tarifa cambió. Cierra y vuelve a consultar los horarios.",
          );
        await sql`update bookings set status='Expirada',changed_by='Sistema',reason=null where court=${court} and day=${day} and status='Pendiente' and expires<=now()`;
        const moved =
          await sql`update bookings b set court=${court},duration=${target.duration},day=${day},hour=${h},amount=${amount},changed_by='Propietario',reason=null
       from courts c where b.id=${id} and b.revision=${version} and c.id=b.court and c.venue=${slug}
       and (b.status='Confirmada' or (b.status='Pendiente' and b.expires>clock_timestamp()))
       and b.day::date + b.hour * interval '1 hour' > (clock_timestamp() at time zone 'America/Bogota')
       and (b.court,b.day,b.hour) is distinct from (${court}::uuid,${day}::text,${h}::integer)`;
        return moved.count
          ? ok()
          : fail(
              "No se realizó el cambio. Actualiza la reserva y elige un turno distinto.",
            );
      });
    }
    if (op === "status") {
      const status = z.enum(["Confirmada", "Cancelada"]).parse(get("status"));
      const result =
        await db`update bookings b set status=${status},changed_by='Propietario',reason=${status === "Cancelada" ? reason.parse(get("reason")) || null : null} from courts c where c.id=b.court and c.venue=${slug} and b.id=${z.uuid().parse(get("id"))} and b.revision=${revision.parse(get("revision"))} and (${status}='Cancelada' or c.active) and ((status='Pendiente' and expires>now()) or (status in ('Confirmada','Bloqueada') and ${status}='Cancelada'))`;
      return result.count
        ? ok()
        : fail(
            "La reserva cambió, expiró o la cancha está inactiva. Revisa la agenda.",
          );
    }
    return fail("Operación inválida.");
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail("Revisa los datos, el celular y los intervalos de horas.");
    if (e instanceof Error && "code" in e && e.code === "23P01")
      return fail(
        "Otro turno se superpone con esta reserva. Elige otro horario.",
      );
    if (e instanceof Error && "code" in e && e.code === "23505")
      return fail(
        "Este horario, correo o nombre ya está ocupado. No se guardaron cambios.",
      );
    console.error(e instanceof Error ? e.name : "Error");
    return fail("No se pudo guardar. Inténtalo de nuevo.");
  }
}
