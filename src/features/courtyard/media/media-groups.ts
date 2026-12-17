import { entryStops } from "../navigation/section-entry";

export const mediaGroups = [...entryStops, "gallery"] as const;
export type MediaGroup = (typeof mediaGroups)[number];

export function isMediaGroup(value: string): value is MediaGroup {
  return mediaGroups.some((group) => group === value);
}

export const portraitNames = ["natural", "solarpunk"] as const;
export type PortraitName = (typeof portraitNames)[number];
export type PortraitReferences = Record<PortraitName, string>;
