import { cookies } from "next/headers";
import { z } from "zod";
import sharp from "sharp";
import { current, db } from "../../../lib/db";
import { verify, hash } from "../../../lib/password.mjs";
const fail = (error: string) => Response.json({ error }, { status: 400 });
const good = () => Response.json({ path: "" });
const text = z.string().trim().min(2).max(90);
const range = z
  .tuple([z.number().int().min(0).max(23), z.number().int().min(0).max(24)])
  .refine(([a, b]) => a < b || (a === 0 && b === 0));
const number = (max: number, min = 1) =>
  z.coerce.number().int().min(min).max(max);
export async function POST(req: Request) {
  try {
    if (
      new URL(req.headers.get("origin") || "about:blank").host !==
      req.headers.get("host")
    )
      return fail("Origen inválido.");
    const user = await current();
    if (!user) return fail("Inicia sesión de nuevo.");
    const f = await req.formData();
    const get = (name: string) => String(f.get(name) ?? "");
    const category = get("category");
    if (category === "security") {
      const password = get("password");
      if (
        password.length < 12 ||
        password.length > 128 ||
        password !== get("repeat") ||
        password === get("current")
      )
        return fail(
          "Usa una contraseña distinta de 12 a 128 caracteres y repítela correctamente.",
        );
      const [attempt] =
        await db`insert into attempts values(${"password:" + user.id},1,now()+interval '5 minutes') on conflict(key) do update set count=case when attempts.until_at<now() then 1 else attempts.count+1 end,until_at=case when attempts.until_at<now() then excluded.until_at else attempts.until_at end returning count`;
      if (attempt.count > 10)
        return fail("Demasiados intentos. Espera cinco minutos.");
      const [account] =
        await db`select password from accounts where id=${user.id}`;
      if (!(await verify(get("current"), account.password)))
        return fail("La contraseña actual es incorrecta.");
      const next = await hash(password);
      await db.begin(async (sql) => {
        const result =
          await sql`update accounts set password=${next} where id=${user.id} and password=${account.password}`;
        if (!result.count) throw Error();
        await sql`delete from sessions where account=${user.id}`;
      });
      (await cookies()).delete("cy");
      return Response.json({ path: "/login" });
    }
    const slug = get("slug"),
      version = number(2147483647).parse(get("version"));
    const [venue] =
      await db`select * from venues where slug=${slug} and owner=${user.id}`;
    if (!venue) return fail("Sede no disponible.");
    const changes: Record<string, any> = { settings_version: version + 1 };
    let path = "",
      kind = "",
      image: Buffer | undefined;
    switch (category) {
      case "general":
        Object.assign(changes, {
          name: text.parse(get("name")),
          address: text.parse(get("address")),
          city: text.parse(get("city")),
          description: z.string().trim().max(400).parse(get("description")),
        });
        break;
      case "hours": {
        if (
          !z
            .array(range)
            .length(7)
            .safeParse(JSON.parse(get("hours"))).success
        )
          return fail("La apertura debe ser anterior al cierre.");
        const exceptions = z
          .record(z.iso.date(), range)
          .parse(JSON.parse(get("exceptions")));
        if (Object.keys(exceptions).length > 365)
          return fail("Puedes registrar hasta 365 fechas especiales.");
        changes.hours = db.json(
          z
            .array(range)
            .length(7)
            .parse(JSON.parse(get("hours"))),
        );
        changes.exceptions = db.json(exceptions);
        break;
      }
      case "rules": {
        const lead = number(10080, 0).parse(get("lead_minutes"));
        const horizon = number(90).parse(get("horizon"));
        if (lead >= horizon * 1440)
          return fail(
            "La anticipación mínima debe ser menor que el plazo máximo.",
          );
        Object.assign(changes, {
          lead_minutes: lead,
          horizon,
          duration: number(3).parse(get("duration")),
          hold_minutes: number(120, 5).parse(get("hold_minutes")),
        });
        break;
      }
      case "notifications": {
        const phone = get("phone").trim();
        if (
          !/^3\d{9}$/.test(phone) &&
          !(phone === "0000000000" && venue.phone === "570000000000")
        )
          return fail("Escribe un celular colombiano de 10 dígitos.");
        changes.phone = "57" + phone;
        changes.whatsapp = get("whatsapp") === "on";
        break;
      }
      case "public": {
        path = get("path").trim().toLowerCase();
        if (
          !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(path) ||
          path.length < 3 ||
          path.length > 60 ||
          ["api", "foto", "panel", "reserva", "login"].includes(path)
        )
          return fail(
            "Elige otro enlace con letras minúsculas, números y guiones.",
          );
        changes.active = get("active") === "on";
        break;
      }
      case "identity": {
        kind = z
          .enum(["logo", "cover", "photo1", "photo2", "photo3"])
          .parse(get("kind"));
        if (get("remove") !== "yes") {
          const file = f.get("image");
          if (!(file instanceof File) || !file.size || file.size > 3000000)
            return fail("Selecciona una imagen de hasta 3 MB.");
          try {
            const source = sharp(Buffer.from(await file.arrayBuffer()), {
              limitInputPixels: 32000000,
            });
            const info = await source.metadata();
            if (!["jpeg", "png", "webp"].includes(info.format))
              return fail("Usa una imagen JPG, PNG o WebP.");
            const size = kind === "logo" ? 512 : 1800;
            image = await source
              .rotate()
              .resize(size, size, { fit: "inside", withoutEnlargement: true })
              .webp({ quality: 86 })
              .toBuffer();
          } catch {
            return fail(
              "No pudimos procesar la imagen. Prueba otra fotografía.",
            );
          }
        }
        break;
      }
      default:
        return fail("Categoría desconocida.");
    }
    return await db.begin(async (sql) => {
      const saved =
        await sql`update venues set ${sql(changes)} where slug=${slug} and owner=${user.id} and settings_version=${version}`;
      if (!saved.count)
        return fail(
          "La sede se modificó en otra ventana. Actualiza antes de guardar.",
        );
      if (path) {
        if (path === slug)
          await sql`delete from venue_paths where venue=${slug} and custom`;
        else
          await sql`insert into venue_paths(path,venue,custom) values(${path},${slug},true) on conflict(venue,custom) do update set path=excluded.path`;
      }
      if (kind) {
        if (image)
          await sql`insert into venue_images values(${slug},${kind},${image}) on conflict(venue,kind) do update set image=excluded.image`;
        else
          await sql`delete from venue_images where venue=${slug} and kind=${kind}`;
      }
      return good();
    });
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail("Revisa los campos y los límites de cada valor.");
    if (e instanceof Error && "code" in e && e.code === "23505")
      return fail("Ese enlace ya pertenece a otra sede.");
    return fail("No se guardaron los cambios. Inténtalo de nuevo.");
  }
}
