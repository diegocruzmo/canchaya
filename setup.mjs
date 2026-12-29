import postgres from "postgres";
import { readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { hash } from "./lib/password.mjs";
const sql = postgres(process.env.DATABASE_URL, {
  ssl: "verify-full",
  prepare: false,
});
try {
  await sql.unsafe(readFileSync("schema.sql", "utf8").replace(/^\uFEFF/, ""));
  await sql.begin(async (tx) => {
    await tx.unsafe(readFileSync("courts.sql", "utf8").replace(/^\uFEFF/, ""));
    await tx.unsafe(
      readFileSync("reservations.sql", "utf8").replace(/^\uFEFF/, ""),
    );
    await tx.unsafe(readFileSync("settings.sql", "utf8").trim());
  });
  async function account(email, admin) {
    const pass = randomBytes(18).toString("base64url");
    const [a] =
      await sql`insert into accounts(email,password,admin) values(${email},${await hash(pass)},${admin}) on conflict do nothing returning id`;
    if (a) appendFileSync(".env.access", email + " " + pass + "\n");
    return a?.id;
  }
  await account("admin@canchaya.local", true);
  if (process.argv.includes("--demo")) {
    const owner = await account("demo@canchaya.local", false);
    if (owner) {
      for (const [slug, name, city, address, i] of [
        ["la-bombonera", "La Bombonera", "Medellín", "El Poblado", 1],
        ["gol-arena", "Gol Arena", "Bogotá", "Chapinero", 2],
        ["zona-gol", "Zona Gol", "Medellín", "Laureles", 3],
      ]) {
        await sql`insert into venues(slug,owner,name,city,address,phone,hours) values(${slug},${owner},${name},${city},${address},'570000000000',${sql.json(Array(7).fill([6, 24]))})`;
        for (let j = 0; j < 2; j++)
          await sql`insert into courts(venue,name,kind,surface,price,photo,rules) values(${slug},${name + (j ? " Sur" : "")},${"Fútbol " + [5, 8, 11][(i + j - 1) % 3]},${i === 2 ? "Sintética cubierta" : "Sintética"},${60000 + i * 20000 + j * 30000},${"/" + (((i + j - 1) % 3) + 1) + ".webp"},${sql.json([{ day: -1, start: 18, end: 24, price: 90000 + i * 20000 + j * 30000 }])})`;
      }
    }
  }
  console.log("Esquema listo");
} finally {
  await sql.end();
}
