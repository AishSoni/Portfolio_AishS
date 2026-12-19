import { defineField, defineType } from "sanity";
import { mediaGroups } from "../src/features/courtyard/media/media-groups";

export const courtyardResume = defineType({
  name: "courtyardResume",
  title: "Courtyard résumé",
  description: "Publish a single document. Replace its PDF when updating the résumé.",
  type: "document",
  fields: [
    defineField({
      name: "pdf",
      title: "Résumé PDF",
      type: "file",
      options: { accept: "application/pdf" },
      validation: (rule) => rule.custom((value) => !!value?.asset || "Select the résumé PDF."),
    }),
  ],
  preview: { prepare: () => ({ title: "Courtyard résumé" }) },
});

export const courtyardMedia = defineType({
  name: "courtyardMedia",
  title: "Courtyard media group",
  type: "document",
  fields: [
    defineField({
      name: "group",
      type: "string",
      options: { list: mediaGroups.map((group) => ({ title: group, value: group })) },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "natural",
      title: "Natural portrait",
      type: "image",
      options: { accept: "image/png,image/webp" },
      hidden: ({ document }) => document?.group !== "kiosk",
      validation: (rule) => rule.custom((value, { document }) =>
        document?.group !== "kiosk" || !!value?.asset || "Select the natural portrait."),
    }),
    defineField({
      name: "solarpunk",
      title: "Solarpunk portrait",
      type: "image",
      options: { accept: "image/png,image/webp" },
      hidden: ({ document }) => document?.group !== "kiosk",
      validation: (rule) => rule.custom((value, { document }) =>
        document?.group !== "kiosk" || !!value?.asset || "Select the solarpunk portrait."),
    }),
    defineField({
      name: "items",
      type: "array",
      hidden: ({ document }) => document?.group === "kiosk",
      of: [{
        name: "mediaItem",
        type: "object",
        fields: [
          defineField({ name: "key", type: "string", validation: (rule) => rule.required() }),
          defineField({
            name: "file",
            type: "file",
            options: { accept: "image/*,video/*" },
            validation: (rule) => rule.required(),
          }),
        ],
      }],
    }),
  ],
});
