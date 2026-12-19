import { crawlerUserAgentPattern } from "./server-constants";

export function requestAudience(userAgent?: string | null): "published" | "portfolio" {
  return userAgent && crawlerUserAgentPattern.test(userAgent) ? "published" : "portfolio";
}
