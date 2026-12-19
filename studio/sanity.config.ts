import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { courtyardMedia, courtyardResume } from "./schema";

export default defineConfig({
  name: "courtyard-media",
  title: "Courtyard Media",
  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? "",
  dataset: process.env.SANITY_STUDIO_DATASET ?? "",
  plugins: [structureTool()],
  schema: { types: [courtyardMedia, courtyardResume] },
});
