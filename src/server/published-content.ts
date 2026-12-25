import "server-only";
import { copy, writeUps } from "../../.velite";
import type { PortfolioCopy } from "../features/portfolio/portfolio-copy";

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

export function getPublishedPhilosophy() {
  const entry = copy.find((entry) => entry.id === "philosophy");
  return entry && { title: entry.title, html: entry.body };
}

export function getPortfolioCopy(): PortfolioCopy {
  const contact = copy.find((entry) => entry.id === "contact");
  if (!contact) throw new Error("Published contact copy is missing.");
  const kiosk = copy.find((entry) => entry.id === "kiosk");
  if (!kiosk) throw new Error("Published kiosk copy is missing.");
  const { fields } = kiosk;
  function kioskField(name: string) {
    const value = fields[name]?.trim().replace(/\s+/g, " ");
    if (!value) throw new Error(`Published kiosk copy needs a ${name} field.`);
    return value;
  }
  return {
    email: contact.fields.email, contactTitle: contact.title, contactPrompt: contact.fields.prompt,
    kiosk: {
      greeting: kiosk.title,
      introductions: [kioskField("introduction"), kioskField("introduction2"), kioskField("introduction3")],
    },
  };
}
