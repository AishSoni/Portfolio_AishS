import { NextResponse, type NextRequest } from "next/server";
import { renderPublishedContent } from "./server/PublishedContent";
import { getPublishedContent } from "./server/published-content";
import { requestAudience } from "./server/request-audience";

export function proxy(request: NextRequest) {
  const cacheControl = "private, no-store";
  if (requestAudience(request.headers.get("user-agent")) === "published") {
    const html = request.method === "HEAD" ? null : renderPublishedContent(getPublishedContent());
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": cacheControl,
        Vary: "User-Agent",
      },
    });
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", cacheControl);
  return response;
}

export const config = { matcher: "/" };
