import { getPublishedWriteUp } from "../../../../server/published-content";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const entry = getPublishedWriteUp((await params).id);
  return entry ? Response.json(entry) : new Response(null, { status: 404 });
}
