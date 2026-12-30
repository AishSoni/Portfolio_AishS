import { isIP } from "node:net";
import { cameraPresetFile, graphicsPresetFile, kioskPresetFile, philosophyPresetFile } from "../../../../features/portfolio/portfolio-constants";
import { presetNames } from "../../../../features/portfolio/render-preset-constants";
import { parseCameraPreset, saveCameraPreset } from "../../../../server/camera-presets";
import { parseKioskPreset, saveKioskPreset } from "../../../../server/kiosk-presets";
import { parsePhilosophyPreset, savePhilosophyPreset } from "../../../../server/philosophy-presets";
import { parseRenderPreset, savePortfolioPreset } from "../../../../server/portfolio-presets";
import { localIpv4Pattern, maxPresetBodyLength } from "../../../../server/preset-constants";

function isLocalOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const { host, hostname, protocol } = new URL(origin);
    if (host !== request.headers.get("host") || protocol !== new URL(request.url).protocol) return false;
    if (hostname === "localhost" || hostname === "[::1]") return true;
    // Allow tuning on a phone connected to the dev machine's LAN.
    return isIP(hostname) === 4 && localIpv4Pattern.test(hostname);
  } catch {
    return false;
  }
}

export async function savePresets(request: Request) {
  if (!isLocalOrigin(request)) {
    return Response.json({ error: "Open the dashboard from localhost or the dev machine’s local IP." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ error: "Expected a JSON preset." }, { status: 415 });
  }
  let file = graphicsPresetFile;
  let save: () => Promise<unknown>;
  try {
    const body = await request.text();
    if (body.length > maxPresetBodyLength) return Response.json({ error: "Preset is too large." }, { status: 413 });
    const data = JSON.parse(body);
    const name = presetNames.find((candidate) => candidate === data?.name);
    if (!name) throw new Error("Choose Desktop or Mobile.");
    if (data.kind === "camera") {
      file = cameraPresetFile;
      const preset = parseCameraPreset(data.preset);
      save = () => saveCameraPreset(name, preset);
    } else if (data.kind === "kiosk") {
      file = kioskPresetFile;
      const preset = parseKioskPreset(data.preset);
      save = () => saveKioskPreset(name, preset);
    } else if (data.kind === "philosophy") {
      file = philosophyPresetFile;
      const preset = parsePhilosophyPreset(data.preset);
      save = () => savePhilosophyPreset(name, preset);
    } else if (data.kind === "graphics" || data.kind === undefined) {
      const preset = parseRenderPreset(data.preset);
      save = () => savePortfolioPreset(name, preset);
    } else {
      throw new Error("Choose a camera, graphics, kiosk, or Philosophy preset.");
    }
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid preset." }, { status: 400 });
  }
  try {
    return Response.json(await save());
  } catch (error) {
    console.error(`Could not write ${file}.`, error);
    return Response.json({ error: `Could not write ${file}. See the dev server log.` }, { status: 500 });
  }
}
