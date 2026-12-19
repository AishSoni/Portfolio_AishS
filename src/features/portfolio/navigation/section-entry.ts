import { stopIds } from "../rail/rail-constants";

export type EntryStop = Exclude<(typeof stopIds)[number], "closing">;

export const entryStops = stopIds.filter((id): id is EntryStop => id !== "closing");

export function resolveSectionEntry(hash: string): EntryStop {
  return explicitSectionEntry(hash) ?? "kiosk";
}

export function explicitSectionEntry(hash: string): EntryStop | undefined {
  return entryStops.find((id) => `#${id}` === hash);
}

export function settledSectionHash(section: (typeof stopIds)[number]): string | undefined {
  if (section === "closing") return undefined;
  return section === "kiosk" ? "" : `#${section}`;
}
