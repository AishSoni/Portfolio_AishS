import { getPublishedPhilosophy } from "../../../server/published-content";

export function GET() {
  const entry = getPublishedPhilosophy();
  return entry ? Response.json(entry) : new Response(null, { status: 404 });
}
