import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { date } from "../lib/domain.ts";
const origin = "http://127.0.0.1:3000";
const db = postgres(process.env.DATABASE_URL, {
  ssl: "verify-full",
  prepare: false,
});
const post = (op, data, cookie = "") =>
  fetch(origin + "/api", {
    method: "POST",
    headers: { origin, cookie },
    body: new URLSearchParams({ op, ...data }),
  });
try {
  const [email, password] = readFileSync(".env.access", "utf8")
    .split("\n")
    .find((x) => x.startsWith("demo@"))
    .trim()
    .split(" ");
  const login = await post("login", { email, password });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  for (const path of ["/", "/la-bombonera", "/panel", "/login"]) {
    const r = await fetch(origin + path, {
      headers: path === "/panel" ? { cookie } : {},
    });
    assert.equal(r.status, 200, path);
    assert.equal(r.redirected, false);
    console.log(path, r.status);
  }
  for (const [view, expected] of Object.entries({
    Resumen: "Ocupación confirmada",
    Agenda: "Todas las canchas",
    Reservas: "Buscar reservas",
    Canchas: "Canchas y tarifas",
    Configuración: "Información general",
  })) {
    const res = await fetch(
      origin + "/panel?slug=la-bombonera&view=" + encodeURIComponent(view),
      { headers: { cookie } },
    );
    const page = await res.text();
    assert.equal(res.status, 200);
    assert.ok(page.includes(expected), view);
    console.log(view, "OK");
  }
  const [court] =
    await db`select c.id,c.price,c.venue from courts c join venues v on v.slug=c.venue join accounts a on a.id=v.owner where a.email=${email} and c.name='La Bombonera'`;
  const data = {
    court: court.id,
    day: date(29),
    hour: 11,
    customer: "Test CanchaYa",
    phone: "3000000000",
    amount: court.price,
  };
  assert.equal((await post("manual", data)).status, 400);
  assert.equal((await post("book", { ...data, amount: 1 })).status, 400);
  const requests = await Promise.all([post("book", data), post("book", data)]);
  assert.deepEqual(requests.map((r) => r.status).sort(), [200, 400]);
  const { path } = await requests.find((r) => r.ok).json();
  const receipt = await (await fetch(origin + path)).text();
  assert.ok(receipt.includes("Pendiente"));
  assert.ok(receipt.includes("https://wa.me/?text="));
  const id = path.split("/").pop();
  const dashboard = async () => {
    const r = await fetch(
      origin + "/panel?slug=" + court.venue + "&day=" + data.day,
      { headers: { cookie } },
    );
    assert.equal(r.status, 200);
    return (await r.text()).split("<script>")[0];
  };
  const before = await dashboard();
  assert.ok(
    before.includes('role="timer"') && before.includes("Test CanchaYa"),
  );

  for (const status of ["Confirmada", "Cancelada"]) {
    const result = await post(
      "status",
      {
        id,
        status,
        slug: court.venue,
        revision: status === "Confirmada" ? 1 : 2,
      },
      cookie,
    );
    assert.equal(result.status, 200);
    if (status === "Confirmada") {
      const summary = await dashboard();
      assert.ok(
        summary.includes("Ingresos proyectados") &&
          summary.includes("$80.000") &&
          summary.includes("Actividad semanal"),
      );
    }
    assert.ok((await (await fetch(origin + path)).text()).includes(status));
  }

  const second = await post("book", data);
  assert.equal(second.status, 200);
  const ticket = (await second.json()).path;
  const cancel = {
    revision: 1,
    id: ticket.split("/").pop(),
    phone: data.phone,
  };
  assert.equal(
    (await post("cancelPlayer", { ...cancel, phone: "3000000001" })).status,
    400,
  );
  assert.equal((await post("cancelPlayer", cancel)).status, 200);
  assert.ok(
    (await (await fetch(origin + ticket)).text()).includes("Cancelada"),
  );
  const free = await (await fetch(origin + "/api?day=" + data.day)).json();
  assert.ok(!free.some((b) => b.court === court.id && b.hour === data.hour));

  const records = async (filter, slug = court.venue) => {
    const res = await fetch(
      origin + "/api/records?slug=" + slug + "&" + filter,
      { headers: { cookie } },
    );
    assert.equal(res.status, 200);
    return res.json();
  };
  const code = receipt.match(/CY-\d{6,}/)?.[0];
  assert.ok(code);
  const [existing] = await records("code=" + code);
  assert.equal(existing.id, id);
  assert.equal(existing.revision, 3);
  assert.equal((await records("code=" + code, "gol-arena")).length, 0);
  const playerHistory = await records("id=" + cancel.id);
  assert.equal(playerHistory[0].actor, "Jugador");
  const [other] =
    await db`select id,price from courts where venue=${court.venue} and name='La Bombonera Sur'`;
  const book = async (params) => {
    const res = await post("book", params);
    assert.ok(res.ok);
    return (await res.json()).path.split("/").pop();
  };
  const target = {
    court: other.id,
    hour: 13,
    day: date(28),
    amount: other.price,
  };
  const source = await book(data);
  let blocker;
  const release = async (id) => {
    const [row] = await db`select revision,status from bookings where id=${id}`;
    if (row.status !== "Cancelada")
      assert.ok(
        (
          await post(
            "status",
            {
              slug: court.venue,
              id,
              status: "Cancelada",
              revision: row.revision,
              reason: "Fin de prueba",
            },
            cookie,
          )
        ).ok,
      );
  };
  try {
    blocker = await book({ ...data, ...target });
    const move = { ...target, id: source, revision: 1, slug: court.venue };
    assert.equal((await post("reschedule", move, cookie)).status, 400);
    const initial = await records("id=" + source);
    assert.equal(initial.length, 1);
    assert.equal(initial[0].hour, data.hour);
    await release(blocker);
    assert.equal(
      (await post("reschedule", { ...move, amount: 1 }, cookie)).status,
      400,
    );
    const moved = await post("reschedule", move, cookie);
    assert.ok(moved.ok, await moved.text());
    assert.equal(
      (
        await post(
          "status",
          { id: source, revision: 1, status: "Cancelada", slug: court.venue },
          cookie,
        )
      ).status,
      400,
    );
    const events = await records("id=" + source);
    assert.equal(events.length, 2);
    assert.equal(events[0].event, "Reprogramación");
    assert.equal(events[0].amount, target.amount);
    assert.equal(events[0].status, "Pendiente");
    assert.equal(events[0].court_name, "La Bombonera Sur");
    assert.equal(events[0].day, target.day);
    const open = await (await fetch(origin + "/api?day=" + data.day)).json();
    assert.ok(!open.some((b) => b.court === court.id && b.hour === data.hour));
  } finally {
    if (blocker) await release(blocker);
    await release(source);
  }
  const last = await records("id=" + source);
  assert.equal(last[0].reason, "Fin de prueba");
  assert.equal(last[0].actor, "Propietario");
  console.log(
    "Códigos, historial, reprogramación, conflictos y cancelación OK",
  );

  const [original] = await db`select * from courts where id=${court.id}`;
  const name = "Prueba " + crypto.randomUUID();
  const copy = {
    slug: original.venue,
    id: original.id,
    name,
    version: original.version,
  };
  assert.equal(
    (await post("duplicateCourt", { ...copy, slug: "gol-arena" }, cookie))
      .status,
    400,
  );
  assert.equal((await post("duplicateCourt", copy, cookie)).status, 200);
  const [clone] =
    await db`select * from courts where venue=${court.venue} and name=${name}`;
  try {
    for (const key of ["price", "kind", "surface", "rules", "photo"])
      assert.deepEqual(clone[key], original[key]);
    assert.equal(clone.active, false);
    assert.equal(clone.maintenance, false);
    const setStatus = (state, version) =>
      post(
        "courtState",
        { state, slug: court.venue, id: clone.id, version },
        cookie,
      );
    assert.ok((await setStatus("En mantenimiento", 1)).ok);
    assert.equal((await setStatus("Activa", 1)).status, 400);
    assert.equal(
      (await post("manual", { ...data, court: clone.id }, cookie)).status,
      400,
    );
    const [inactive] =
      await db`select active,maintenance from courts where id=${clone.id}`;
    assert.equal(inactive.active, false);
    assert.equal(inactive.maintenance, true);
    const panel = await fetch(
      origin + "/panel?slug=la-bombonera&view=Canchas",
      { headers: { cookie } },
    );
    const text = await panel.text();
    assert.ok(
      text.includes(name) &&
        text.includes("En mantenimiento") &&
        text.includes("Ocupación del día"),
    );
    assert.ok(
      !(await (await fetch(origin + "/la-bombonera")).text()).includes(name),
    );
    assert.ok((await setStatus("Activa", 2)).ok);
    assert.ok(
      (await (await fetch(origin + "/la-bombonera")).text()).includes(name),
    );
    assert.ok((await setStatus("Inactiva", 3)).ok);
    assert.equal(
      (await db`select id from bookings where court=${clone.id}`).length,
      0,
    );
    console.log("Copia, mantenimiento, versión y catálogo OK");
  } finally {
    await db`delete from courts where id=${clone.id} and name=${name} and venue=${court.venue} and not exists(select 1 from bookings where court=${clone.id})`;
  }
  await post("logout", {}, cookie);
  console.log("Flujo y concurrencia OK");
} finally {
  await db.end();
}
