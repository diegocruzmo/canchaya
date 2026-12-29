import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./upgrade.css";
export const metadata = {
  title: "CanchaYa · Reserva tu cancha",
  description:
    "Encuentra canchas de fútbol y solicita tu horario sin crear una cuenta.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
