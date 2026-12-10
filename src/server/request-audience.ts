// Product tokens, including recognized crawlers embedded in a browser-style UA.
const crawler = /(?:^|[^a-z0-9_-])(?:googlebot(?:-[a-z]+)?|bingbot|duckduckbot|applebot(?:-extended)?|yandexbot|baiduspider|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-searchbot|claude-user|perplexitybot|perplexity-user)(?=$|[^a-z0-9_-])/i;

export function requestAudience(userAgent?: string | null): "published" | "courtyard" {
  return userAgent && crawler.test(userAgent) ? "published" : "courtyard";
}
