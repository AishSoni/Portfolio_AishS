import "server-only";
import { copy, writeUps } from "../../.velite";
import type { CourtyardCopy } from "../features/courtyard/courtyard-copy";

export interface PublishedEntry {
  id: string;
  title: string;
  fields?: Readonly<Record<string, string>>;
  /** Complete, pre-rendered markup from the trusted published-content build. */
  html: string;
}

export function getPublishedContent(): readonly PublishedEntry[] {
  return [
    ...copy.map(({ id, title, fields, body }) => ({ id, title, fields, html: body })),
    ...writeUps.map(({ id, title, preview, body }) => ({ id, title, fields: { preview }, html: body })),
  ];
}

export function getPublishedWriteUp(id: string): PublishedEntry | undefined {
  const entry = writeUps.find((entry) => entry.id === id);
  return entry && { id: entry.id, title: entry.title, html: entry.body };
}

export function getCourtyardCopy(): CourtyardCopy {
  const contact = copy.find((entry) => entry.id === "contact");
  if (!contact) throw new Error("Published contact copy is missing.");
  return { email: contact.fields.email, contactTitle: contact.title, contactPrompt: contact.fields.prompt };
}
