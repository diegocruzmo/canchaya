import { catalog } from "../../lib/db";
import Explore from "../explore";
import { notFound } from "next/navigation";
export default async function Venue({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const data = await catalog((await params).slug);
  if (!data.venues.length) notFound();
  return <Explore {...data} single />;
}
