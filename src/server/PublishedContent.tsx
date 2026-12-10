import type { PublishedEntry } from "./published-content";

const htmlEntities: Record<string, string> = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => htmlEntities[char]);
}

// A raw document keeps this response independent of the App Router bootstrap.
export function renderPublishedContent(entries: readonly PublishedEntry[]) {
  const articles = entries.map((entry) => `
          <article id="${escapeHtml(entry.id)}">
            <h2>${escapeHtml(entry.title)}</h2>
            <div>${entry.html}</div>
          </article>`).join("");
  return `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Aish Soni — The Courtyard</title>
      </head>
      <body>
        <main>
          <h1>Aish Soni — The Courtyard</h1>
          ${articles}
        </main>
      </body>
    </html>`;
}
