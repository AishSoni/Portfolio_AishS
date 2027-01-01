import "server-only";
import { copy } from "../../.velite";
import writeUps from "../../.velite/writeUps.json";
import type { PortfolioCopy } from "../features/portfolio/portfolio-copy";
import { isProjectId, readSelectedWorkCopy } from "../features/portfolio/sections/selected-work/content";

export interface PublishedEntry {
  id: string;
  title: string;
  fields?: Readonly<Record<string, string>>;
  /** Complete, pre-rendered markup from the trusted published-content build. */
  html: string;
  liveUrl?: string;
}

export function getPublishedContent(): readonly PublishedEntry[] {
  return [
    ...copy.map(({ id, title, fields, body }) => ({ id, title, fields, html: body })),
    ...writeUps.map(({ id, title, preview, body }) =>
      ({ id, title, fields: { preview }, html: body, liveUrl: projectLiveUrl(id) })),
  ];
}

export function getPublishedWriteUp(id: string): PublishedEntry | undefined {
  const entry = writeUps.find((entry) => entry.id === id);
  return entry && { id: entry.id, title: entry.title, html: entry.body, liveUrl: projectLiveUrl(id) };
}

export function getPublishedSelectedWork() {
  const entry = copy.find(({ id }) => id === "selected-work");
  if (!entry) throw new Error("Published Selected Work copy is missing.");
  return readSelectedWorkCopy(entry.title, entry.fields);
}

function projectLiveUrl(id: string) {
  if (!isProjectId(id)) return undefined;
  return Object.values(getPublishedSelectedWork().slots).find((project) => project.id === id)?.liveUrl;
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
