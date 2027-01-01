import { getPublishedSelectedWork } from "../../../server/published-content";

export function GET() {
  return Response.json(getPublishedSelectedWork());
}
