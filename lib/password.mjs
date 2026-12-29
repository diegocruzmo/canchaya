import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hash(pass, salt = randomBytes(16).toString("hex")) {
  const buf = await derive(pass, salt, 64);
  return salt + ":" + buf.toString("hex");
}
export async function verify(pass, stored) {
  const value = await hash(pass, stored?.split(":")[0]);
  return !!stored && timingSafeEqual(Buffer.from(value), Buffer.from(stored));
}
