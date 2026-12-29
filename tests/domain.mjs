import test from "node:test";
import assert from "node:assert/strict";
import {
  courtWeek,
  courtState,
  bookingCode,
  occupancyLabel,
  weekOf,
  dailyTotals,
  countdown,
  date,
  slots,
  rate,
  turnPrice,
  vacant,
} from "../lib/domain.ts";
const now = Date.parse("2026-12-29T17:15:00-05:00");
const v = { hours: Array(7).fill([6, 24]) };
test("hora mínima, medianoche y límite de 30 días en Colombia", () => {
  assert.deepEqual(slots(v, date(0, now), now), [19, 20, 21, 22, 23]);
  assert.equal(slots(v, date(30, now), now).length, 18);
  assert.deepEqual(slots(v, date(31, now), now), []);
  assert.deepEqual(
    slots({ hours: Array(7).fill([0, 0]) }, date(1, now), now),
    [],
  );
});
test("tarifa por día y hora, prioridad y fin excluyente", () => {
  const c = {
    price: 50,
    rules: [
      { day: 2, start: 18, end: 20, price: 80 },
      { day: -1, start: 18, end: 22, price: 60 },
    ],
  };
  assert.equal(rate(c, date(0, now), 18), 80);
  assert.equal(rate(c, date(0, now), 20), 60);
  assert.equal(rate(c, date(0, now), 22), 50);
  assert.equal(rate(c, date(1, now), 18), 60);
});

test("semana de lunes a domingo incluso en cambio de año", () => {
  const week = weekOf("2027-01-03");
  assert.equal(week[0], "2026-12-28");
  assert.equal(week[6], "2027-01-03");
  assert.deepEqual(weekOf("2026-12-28"), week);
});
test("resumen excluye bloqueos, otras fechas y solicitudes sin confirmar", () => {
  const day = "2026-12-29",
    venue = { hours: Array(7).fill([8, 11]) };
  const courts = [
    { id: "a", active: true },
    { id: "b", active: true },
    { id: "c", active: false },
  ];
  const b = { day, court: "a", hour: 8, amount: 110000, status: "Confirmada" };
  const rows = [
    b,
    { ...b, hour: 9, status: "Bloqueada" },
    { ...b, hour: 10, status: "Pendiente" },
    { ...b, court: "b", status: "Expirada" },
    { ...b, court: "b", hour: 9, status: "Cancelada" },
    { ...b, day: "2026-12-30" },
    { ...b, court: "c", status: "Bloqueada" },
  ];
  assert.deepEqual(dailyTotals(day, venue, courts, rows), {
    day,
    confirmed: 1,
    capacity: 5,
    occupied: 1,
    revenue: 110000,
    occupancy: 20,
  });
  assert.equal(
    dailyTotals(day, { hours: Array(7).fill([0, 0]) }, courts, []).occupancy,
    null,
  );
});
test("cuenta regresiva con redondeo y expiración", () => {
  assert.equal(countdown(now + 1800000, now), "30:00");
  assert.equal(countdown(now + 1, now), "00:01");
  assert.equal(countdown(now, now + 1), "00:00");
});

test("ocupación baja se diferencia de una semana vacía", () => {
  assert.equal(occupancyLabel(100 / 252), "0,4%");
  assert.equal(occupancyLabel(100 / 5000), "<0,1%");
  assert.equal(occupancyLabel(0), "0%");
  assert.equal(occupancyLabel(null), "—");
});

test("códigos sin truncar el número de reserva", () => {
  assert.equal(bookingCode("1"), "CY-000001");
  assert.equal(bookingCode("1000000"), "CY-1000000");
});

test("estadísticas por cancha y mantenimiento sin perder reservas confirmadas", () => {
  const day = "2026-12-29",
    c = { id: "a", active: true, maintenance: false },
    venue = { hours: Array(7).fill([8, 12]) };
  const b = { day, court: "a", hour: 9, amount: 80000, status: "Confirmada" };
  const bookings = [
    b,
    { ...b, court: "b" },
    { ...b, hour: 10, status: "Bloqueada" },
  ];
  const totals = courtWeek(day, venue, c, bookings)[1];
  assert.equal(totals.capacity, 3);
  assert.equal(totals.revenue, 80000);
  assert.equal(totals.confirmed, 1);
  assert.equal(courtState(c), "Activa");
  const offline = { ...c, active: false, maintenance: true };
  assert.equal(courtState(offline), "En mantenimiento");
  assert.equal(courtState({ ...offline, maintenance: false }), "Inactiva");
  const closed = courtWeek(day, venue, offline, bookings)[1];
  assert.equal(closed.capacity, 0);
  assert.equal(closed.occupancy, null);
  assert.equal(closed.confirmed, 1);
});

test("excepciones, anticipación y turnos de dos horas", () => {
  const tomorrow = date(1, now);
  const rules = {
    ...v,
    duration: 2,
    lead_minutes: 30,
    horizon: 2,
    exceptions: { [tomorrow]: [0, 0], [date(2, now)]: [8, 11] },
  };
  assert.deepEqual(slots(rules, date(0, now), now), [18, 19, 20, 21, 22]);
  assert.deepEqual(slots(rules, tomorrow, now), []);
  assert.deepEqual(slots(rules, date(2, now), now), [8, 9]);
  assert.deepEqual(slots(rules, date(3, now), now), []);
});
test("tarifas por franja y ocupación parcial del turno", () => {
  assert.equal(
    turnPrice(
      { price: 50, rules: [{ day: -1, start: 18, end: 23, price: 70 }] },
      date(0, now),
      17,
      2,
    ),
    120,
  );
  assert.equal(vacant([{ court: "a", hour: 18 }], "a", 17, 2), false);
  assert.equal(vacant([{ court: "a", hour: 18 }], "a", 16, 2), true);
});
