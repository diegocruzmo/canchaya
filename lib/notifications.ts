import { money, time } from "./domain";
type Notice = {
  code: string;
  customer: string;
  phone: string;
  venue: string;
  court: string;
  day: string;
  hour: number;
  duration: number;
  amount: number;
};
export interface ReservationChannel {
  prepare(
    destination: string,
    booking: Notice,
  ): Promise<{ href: string | null }>;
}
export const whatsapp: ReservationChannel = {
  async prepare(destination, b) {
    const message = [
      "⚽ CanchaYa · Solicitud " + b.code,
      b.venue === b.court ? b.venue : b.venue + " · " + b.court,
      b.day + " · " + time(b.hour) + " – " + time(b.hour + b.duration),
      b.customer + " · " + b.phone,
      "Total: " + money(b.amount) + " COP",
      "¿Me confirmas la reserva?",
    ].join("\n");
    return {
      href:
        "https://wa.me/" +
        (destination === "570000000000" ? "" : destination) +
        "?text=" +
        encodeURIComponent(message),
    };
  },
};
