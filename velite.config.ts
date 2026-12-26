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
    if (!philosophy || !/^(?:<p>[^<]+<\/p>\s*)+$/.test(philosophy.body) ||
      philosophy.body.match(/<p>/g)?.length !== philosophyCueWindows.length) {
      throw new Error("Published Philosophy copy needs one plain-text paragraph per cue.");
    }
  },
});
