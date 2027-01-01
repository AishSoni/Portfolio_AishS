import type { EntryStop } from "../navigation/section-entry";
import type { LoadingStrategy } from "./loading-presets";

export const mainGroups = ["world", "baked-lighting", "kiosk-portraits", "philosophy", "selected-work"] as const;
export type MainGroup = (typeof mainGroups)[number];

export function planMainGroups(entry: EntryStop, strategy: LoadingStrategy, baked: boolean) {
  const entryGroups = new Set<MainGroup>(["world"]);
  if (baked) entryGroups.add("baked-lighting");
  if (entry === "kiosk") entryGroups.add("kiosk-portraits");
  if (entry === "philosophy") entryGroups.add("philosophy");
  if (entry === "selected-work") entryGroups.add("selected-work");

  const required = mainGroups.filter((group) => group !== "baked-lighting" || baked);
  // Eager world comparisons still keep interactions scoped to their entry destination.
  if (strategy === "eager") {
    for (const group of required) {
      if (group === "world" || group === "baked-lighting") entryGroups.add(group);
    }
  }
  return { entry: [...entryGroups], background: required.filter((group) => !entryGroups.has(group)), required };
}
