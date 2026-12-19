import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import type { PresetName } from "../features/portfolio/render-presets";

export function object(value: unknown, key: string): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  throw new Error(`${key} must be an object.`);
}

export function bounded(value: unknown, key: string, min: number, max: number) {
  if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max) return value;
  throw new Error(`${key} must be a number from ${min} to ${max}.`);
}

export function createPresetStore<T>(path: () => string, fileName: string, parse: (value: unknown) => T) {
  let pendingWrite: Promise<unknown> = Promise.resolve();

  async function read(pathname: string) {
    try {
      const file = object(JSON.parse(await readFile(pathname, "utf8")), "Preset file");
      return { file, presets: { Desktop: parse(file.Desktop), Mobile: parse(file.Mobile) } };
    } catch (cause) {
      throw new Error(`Could not load ${fileName}.`, { cause });
    }
  }

  return {
    async read() {
      return (await read(path())).presets;
    },
    save(name: PresetName, value: T) {
      const pathname = path();
      const save = pendingWrite.then(async () => {
        const { file, presets } = await read(pathname);
        const temp = `${pathname}.${randomUUID()}.tmp`;
        try {
          await writeFile(temp, `${JSON.stringify({ ...file, [name]: value }, null, 2)}\n`, { flag: "wx" });
          await rename(temp, pathname);
        } catch (error) {
          await rm(temp, { force: true }).catch(() => {});
          throw error;
        }
        return { ...presets, [name]: value };
      });
      pendingWrite = save.catch(() => {});
      return save;
    },
  };
}
