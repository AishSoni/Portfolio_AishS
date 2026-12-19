import type { EntryStop } from "../navigation/section-entry";
import type { LoadingStrategy } from "./loading-presets";

export const mainGroups = ["world", "baked-lighting", "kiosk-portraits"] as const;
export type MainGroup = (typeof mainGroups)[number];

export function planMainGroups(entry: EntryStop, strategy: LoadingStrategy, baked: boolean) {
  const entryGroups = new Set<MainGroup>(["world"]);
  if (baked) entryGroups.add("baked-lighting");
  if (entry === "kiosk") entryGroups.add("kiosk-portraits");

  const required = mainGroups.filter((group) => group !== "baked-lighting" || baked);
  // Even eager entry skips the portraits when the starting view does not use the kiosk.
  if (strategy === "eager") {
    for (const group of required) {
      if (group !== "kiosk-portraits") entryGroups.add(group);
    }
  }
  return { entry: [...entryGroups], background: required.filter((group) => !entryGroups.has(group)), required };
}
