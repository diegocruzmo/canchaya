import { catalog } from "../lib/db";
import Explore from "./explore";
export const dynamic = "force-dynamic";
export default async function Home() {
  return <Explore {...await catalog()} />;
}
