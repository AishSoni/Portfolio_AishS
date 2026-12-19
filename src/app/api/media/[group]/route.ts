import { isMediaGroup } from "../../../../features/portfolio/media/media-groups";
import { readPublishedMedia } from "../../../../server/sanity/media";

export async function GET(_request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  if (!isMediaGroup(group)) return Response.json({ error: "Unknown media group." }, { status: 404 });

  const start = performance.now();
  const headers = () => ({
    "Cache-Control": "no-store",
    "Server-Timing": `sanity;dur=${(performance.now() - start).toFixed(2)}`,
  });
  try {
    const media = await readPublishedMedia(group);
    if (!media) {
      return Response.json({ error: "The published kiosk portrait pair is incomplete." }, { status: 503, headers: headers() });
    }
    return Response.json(media, { headers: headers() });
  } catch {
    return Response.json({ error: "Published media is unavailable." }, { status: 503, headers: headers() });
  }
}
