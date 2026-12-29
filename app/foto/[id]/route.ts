import { db, current } from "../../../lib/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await current();
  const [c] =
    await db`select c.photo from courts c join venues v on v.slug=c.venue join accounts a on a.id=v.owner where c.id::text=${id} and ((c.active and v.active and a.active) or v.owner=${user?.id ?? null})`;
  if (!c?.photo.startsWith("data:")) return new Response(null, { status: 404 });
  const [mime, data] = c.photo.split(",");
  return new Response(Buffer.from(data, "base64"), {
    headers: {
      "Content-Type": mime.slice(5, -7),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
