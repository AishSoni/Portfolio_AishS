import { join } from "node:path";

// Keep these path segments literal for production file tracing.
export const graphicsPresetPath = join(process.cwd(), "config", "graphics-preset.json");
export const cameraPresetPath = join(process.cwd(), "config", "camera-preset.json");
export const kioskPresetPath = join(process.cwd(), "config", "kiosk-preset.json");
export const philosophyPresetPath = join(process.cwd(), "config", "philosophy-preset.json");
export const presetTintPattern = /^#[0-9a-f]{6}$/i;
export const maxPresetBodyLength = 8_192;
export const localIpv4Pattern = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
