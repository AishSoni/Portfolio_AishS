import { crawlerUserAgentPattern } from "./server-constants";

export function requestAudience(userAgent?: string | null): "published" | "courtyard" {
  return userAgent && crawlerUserAgentPattern.test(userAgent) ? "published" : "courtyard";
}
