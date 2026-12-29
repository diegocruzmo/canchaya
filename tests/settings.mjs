import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { hash } from "../lib/password.mjs";
import { date } from "../lib/domain.ts";
import sharp from "sharp";
const db = postgres(process.env.DATABASE_URL, {
  ssl: "verify-full",
  prepare: false,
});
const origin = "http://127.0.0.1:3000",
  slug = "test-" + randomUUID(),
  email = slug + "@example.com",
  password = randomUUID();
let cookie = "",
  version = 1;
async function post(data, settings = false) {
  const body = new FormData();
  for (const [k, v] of Object.entries(data)) body.append(k, v);
  return fetch(origin + (settings ? "/api/settings" : "/api"), {
    method: "POST",
    body,
    headers: { origin, cookie },
  });
}
async function save(category, fields, ok = true) {
  const r = await post({ slug, version, category, ...fields }, true);
  const info = await r.json();
  assert.equal(r.ok, ok, category + " " + JSON.stringify(info));
  if (ok) version++;
}
try {
  const [{ id }] =
    await db`insert into accounts(email,password) values(${email},${await hash(password)}) returning id`;
  const hours = Array(7).fill([8, 21]);
  await db`insert into venues(slug,owner,name,city,address,phone,hours,active) values(${slug},${id},'Pruebas','Cali','Calle 1','573000000000',${db.json(hours)},false)`;
  const login = await post({ op: "login", email, password });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];
  const general = {
    name: "Sede temporal",
    city: "Bogotá",
    address: "Calle 100",
    description: "Descripción temporal",
  };
  await save("general", { ...general, slug: "la-bombonera" }, false);
  await save("general", general);
  await save("general", { ...general, version: 1 }, false);
  await save("hours", {
    hours: JSON.stringify(hours),
    exceptions: JSON.stringify({ [date(1)]: [0, 0], [date(2)]: [10, 16] }),
  });
  await save("rules", {
    duration: 2,
    lead_minutes: 30,
    horizon: 7,
    hold_minutes: 15,
  });
  await save("notifications", { phone: "3000000000" });
  const image = new Blob(
    [
      await sharp({
        create: { width: 20, height: 20, channels: 3, background: "green" },
      })
        .png()
        .toBuffer(),
    ],
    { type: "image/png" },
  );
  await save("identity", { kind: "logo", image });
  await save("public", { path: "la-bombonera", active: "on" }, false);
  await save("public", { path: slug + "-new", active: "on" });
  const [{ id: court }] =
    await db`insert into courts(venue,name,kind,surface,price,photo) values(${slug},'Prueba','Fútbol 5','Sintética',50000,'/1.webp') returning id`;
  const page = await fetch(origin + "/" + slug + "-new");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Descripción temporal/);
  assert.equal(
    (
      await fetch(origin + "/api/brand?venue=" + slug + "&kind=logo")
    ).headers.get("content-type"),
    "image/webp",
  );
  const book = {
    op: "book",
    hour: 11,
    court,
    phone: "3000000000",
    customer: "Prueba",
    amount: 100000,
    duration: 2,
    day: date(2),
  };
  for (const fields of [
    { day: date(1) },
    { hour: 15 },
    { day: date(8) },
    { amount: 50000 },
  ])
    assert.equal((await post({ ...book, ...fields })).ok, false);
  const res = await post(book);
  assert.equal(res.ok, true, await res.text());
  assert.equal((await post({ ...book, hour: 12 })).ok, false);
  const [b] =
    await db`select b.duration,h.duration as history,v.whatsapp,extract(epoch from b.expires-b.created) as ttl from bookings b join booking_history h on h.booking=b.id join courts c on c.id=b.court join venues v on c.venue=v.slug where b.court=${court}`;
  assert.equal(b.duration, 2);
  assert.equal(b.history, 2);
  assert.equal(b.whatsapp, false);
  assert(Math.abs(Number(b.ttl) - 900) < 10);
  await save("public", { path: slug });
  assert.equal(
    (await fetch(origin + "/api/brand?venue=" + slug + "&kind=logo")).status,
    404,
  );
  const next = randomUUID();
  await save("security", { password: next, repeat: next, current: password });
  await save("general", general, false);
  assert.equal((await post({ op: "login", email, password: next })).ok, true);
  console.log(
    "OK: siete categorías, aislamiento, concurrencia, QR destino, imagen, duración, vencimiento y solapamiento",
  );
} finally {
  try {
    await db.begin(async (tx) => {
      await tx`delete from booking_history where booking in (select b.id from bookings b join courts c on c.id=b.court where c.venue=${slug})`;
      await tx`delete from bookings where court in (select id from courts where venue=${slug})`;
      await tx`delete from courts where venue=${slug}`;
      await tx`delete from venues where slug=${slug}`;
      await tx`delete from accounts where email=${email}`;
    });
  } finally {
    await db.end();
  }
}
