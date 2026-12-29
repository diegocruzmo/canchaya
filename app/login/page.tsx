import { Form, Header, Submit } from "../ui";
import { current } from "../../lib/db";
import { redirect } from "next/navigation";
export default async function Login() {
  if (await current()) redirect("/panel");
  return (
    <>
      <Header />
      <div className="box center">
        <h2>Acceso al panel</h2>
        <p>Ingresa con tu cuenta de propietario o administrador.</p>
        <Form op="login">
          <label>
            Correo electrónico
            <input required type="email" name="email" />
          </label>
          <label>
            Contraseña
            <input required type="password" name="password" />
          </label>
          <Submit>Iniciar sesión</Submit>
        </Form>
      </div>
    </>
  );
}
