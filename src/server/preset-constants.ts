import { join } from "node:path";

// Keep these path segments literal so the production build traces only the preset file.
export const presetPath = join(process.cwd(), "config", "courtyard-presets.json");
export const presetTintPattern = /^#[0-9a-f]{6}$/i;
export const maxPresetBodyLength = 8_192;
export const localIpv4Pattern = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
