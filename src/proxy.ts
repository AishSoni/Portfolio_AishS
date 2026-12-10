import { NextResponse, type NextRequest } from "next/server";
import { renderPublishedContent } from "./server/PublishedContent";
import { getPublishedContent } from "./server/published-content";
import { requestAudience } from "./server/request-audience";
import { courtyardCacheControl } from "./server/server-constants";

export function proxy(request: NextRequest) {
  if (requestAudience(request.headers.get("user-agent")) === "published") {
    const html = request.method === "HEAD" ? null : renderPublishedContent(getPublishedContent());
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": courtyardCacheControl,
        Vary: "User-Agent",
      },
    });
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", courtyardCacheControl);
  return response;
}

export const config = { matcher: "/" };
