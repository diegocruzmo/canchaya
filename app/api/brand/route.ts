import { current, db } from "../../../lib/db";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const account = await current();
  const [row] =
    await db`select i.image from venue_images i join venues v on v.slug=i.venue join accounts a on a.id=v.owner where i.venue=${p.get("venue")} and i.kind=${p.get("kind")} and ((v.active and a.active) or v.owner=${account?.id ?? null})`;
  if (!row) return new Response(null, { status: 404 });
  return new Response(row.image, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
