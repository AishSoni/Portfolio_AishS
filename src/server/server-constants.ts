// Product tokens, including recognized crawlers embedded in a browser-style UA.
export const crawlerUserAgentPattern = /(?:^|[^a-z0-9_-])(?:googlebot(?:-[a-z]+)?|bingbot|duckduckbot|applebot(?:-extended)?|yandexbot|baiduspider|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-searchbot|claude-user|perplexitybot|perplexity-user)(?=$|[^a-z0-9_-])/i;
export const courtyardCacheControl = "private, no-store";

export const htmlEntities: Readonly<Record<string, string>> = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
};
