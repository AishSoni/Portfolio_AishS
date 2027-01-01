import { siteLanguage, siteTitle } from "../site-constants";
import type { PublishedEntry } from "./published-content";
import { htmlEntities } from "./server-constants";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => htmlEntities[char]);
}

// A raw document keeps this response independent of the App Router bootstrap.
export function renderPublishedContent(entries: readonly PublishedEntry[]) {
  const articles = entries.map((entry) => `
          <article id="${escapeHtml(entry.id)}">
            <h2>${escapeHtml(entry.title)}</h2>
            ${Object.entries(entry.fields ?? {}).map(([key, value]) =>
              `<p data-field="${escapeHtml(key)}">${escapeHtml(value)}</p>`).join("")}
            <div>${entry.html}</div>
            ${entry.liveUrl ? `<p><a href="${escapeHtml(entry.liveUrl)}">Visit ${escapeHtml(entry.title)}</a></p>` : ""}
          </article>`).join("");
  return `<!doctype html>
    <html lang="${escapeHtml(siteLanguage)}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(siteTitle)}</title>
      </head>
      <body>
        <main>
          <h1>${escapeHtml(siteTitle)}</h1>
          ${articles}
        </main>
      </body>
    </html>`;
}
