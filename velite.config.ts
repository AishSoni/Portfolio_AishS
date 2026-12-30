import { defineCollection, defineConfig, s } from "velite";
import { philosophyCueWindows } from "./src/features/portfolio/sections/philosophy/presentation";
import { renderEditorialBody, validateEditorial } from "./src/server/editorial-mdx";

const body = () => s.mdx({ copyLinkedFiles: false, remarkPlugins: [validateEditorial] });
const fields = () => ({
  id: s.slug(),
  title: s.string().trim().min(1),
  draft: s.boolean().default(false),
});

const copy = defineCollection({
  name: "Copy",
  pattern: "copy/**/*.mdx",
  schema: s.object({ ...fields(), fields: s.record(s.string()).default({}), body: body() }),
});

const writeUps = defineCollection({
  name: "WriteUp",
  pattern: "write-ups/**/*.mdx",
  schema: s.object({ ...fields(), preview: s.string().trim().min(1), body: body() }),
});

export default defineConfig({
  collections: { copy, writeUps },
  prepare(data) {
    data.copy = data.copy.filter((entry) => !entry.draft);
    data.writeUps = data.writeUps.filter((entry) => !entry.draft);
    const ids = new Set<string>();
    for (const entry of [...data.copy, ...data.writeUps]) {
      if (ids.has(entry.id)) throw new Error(`Duplicate published content ID: ${entry.id}`);
      ids.add(entry.id);
      entry.body = renderEditorialBody(entry.body);
    }
    const contact = data.copy.find((entry) => entry.id === "contact");
    if (!contact?.fields.prompt?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.fields.email ?? "")) {
      throw new Error("Published contact copy needs a prompt and a valid email address.");
    }
    const philosophy = data.copy.find((entry) => entry.id === "philosophy");
    // Shot headings guide editing; the cinematic and crawler copy share the ordered paragraphs.
    let rest = philosophy?.body.trim() ?? "";
    const paragraphs = philosophyCueWindows.map(({ title }) => {
      const heading = `<h2>${title}</h2>`;
      const paragraph = rest.startsWith(heading)
        ? rest.slice(heading.length).trimStart().match(/^<p>(?:[^<]|<br\/>|<strong>[^<]+<\/strong>)+<\/p>/)?.[0]
        : undefined;
      if (!paragraph || (paragraph.match(/<strong>/g)?.length ?? 0) > 1) {
        throw new Error(`Published Philosophy needs one paragraph under “${title}”, with at most one accent.`);
      }
      rest = rest.slice(rest.indexOf(paragraph) + paragraph.length).trimStart();
      return paragraph;
    });
    if (!philosophy || rest) throw new Error("Published Philosophy must contain only the three shot headings and thoughts.");
    philosophy.body = paragraphs.join("\n");
  },
});
