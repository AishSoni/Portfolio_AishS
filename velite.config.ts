import { defineCollection, defineConfig, s } from "velite";
import { philosophyCueWindows } from "./src/features/portfolio/sections/philosophy/presentation";
import { renderEditorialBody, validateEditorial } from "./src/server/editorial-mdx";
import { isProjectId, readSelectedWorkCopy } from "./src/features/portfolio/sections/selected-work/content";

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
  schema: s.object({ ...fields(), preview: s.string().trim().min(1), placeholder: s.boolean().default(false), body: body() }),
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
    // Shot names guide editing; only the headline and prose are published.
    let rest = philosophy?.body.trim() ?? "";
    const shots = philosophyCueWindows.map(({ title }) => {
      const label = `<h2>${title}</h2>`;
      const content = rest.startsWith(label) ? rest.slice(label.length).trimStart() : "";
      const shot = content.match(
        /^(<h3>(?:[^<]|<em>[^<]+<\/em>|<strong>[^<]+<\/strong>)+<\/h3>)\s*((?:<p>(?:[^<]|<br\/>|<em>[^<]+<\/em>)+<\/p>\s*)+)/,
      );
      if (!shot || (shot[1].match(/<(?:em|strong)>/g)?.length ?? 0) > 1) {
        throw new Error(`Published Philosophy needs a headline and prose under “${title}”. Use at most one headline accent, and only italics and line breaks in the prose.`);
      }
      rest = content.slice(shot[0].length);
      return `<section>${shot[1]}<div class="philosophy-prose">${shot[2].trimEnd()}</div></section>`;
    });
    if (!philosophy || rest) throw new Error("Published Philosophy must contain exactly three shots with a headline and prose.");
    philosophy.body = shots.join("\n");
    const station = data.copy.find((entry) => entry.id === "selected-work");
    if (!station) throw new Error("Published Selected Work copy is missing.");
    const selectedWork = readSelectedWorkCopy(station.title, station.fields);
    for (const entry of data.writeUps) {
      if (!isProjectId(entry.id) || entry.placeholder) continue;
      const project = Object.values(selectedWork.slots).find(({ id }) => id === entry.id);
      if (!project?.liveUrl) throw new Error(`Published project ${entry.id} needs a live URL in Selected Work.`);
    }
  },
});
