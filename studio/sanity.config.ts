import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { mediaGroup, resumeDocument } from "./schema";

export default defineConfig({
  name: "portfolio-studio",
  title: "Portfolio Studio",
  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? "",
  dataset: process.env.SANITY_STUDIO_DATASET ?? "",
  plugins: [structureTool()],
  schema: { types: [mediaGroup, resumeDocument] },
});
