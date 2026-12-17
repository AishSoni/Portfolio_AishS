import { stopIds } from "../rail/rail-constants";

export type EntryStop = Exclude<(typeof stopIds)[number], "closing">;

export const entryStops = stopIds.filter((id): id is EntryStop => id !== "closing");

export function resolveSectionEntry(hash: string): EntryStop {
  return entryStops.find((id) => `#${id}` === hash) ?? "kiosk";
}
