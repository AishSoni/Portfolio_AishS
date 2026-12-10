import { isIP } from "node:net";
import { presetNames } from "../../../../features/courtyard/render-presets";
import { parseRenderPreset, saveCourtyardPreset } from "../../../../server/courtyard-presets";

function isLocalOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const { host, hostname, protocol } = new URL(origin);
    if (host !== request.headers.get("host") || protocol !== new URL(request.url).protocol) return false;
    if (hostname === "localhost" || hostname === "[::1]") return true;
    // Allow tuning on a phone connected to the dev machine's LAN.
    return isIP(hostname) === 4 && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || process.env.NEXT_PUBLIC_COURTYARD_DEV !== "1") {
    return new Response(null, { status: 404 });
  }
  if (!isLocalOrigin(request)) {
    return Response.json({ error: "Open the dashboard from localhost or the dev machine’s local IP." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ error: "Expected a JSON preset." }, { status: 415 });
  }
  let name;
  let preset;
  try {
    const body = await request.text();
    if (body.length > 8192) return Response.json({ error: "Preset is too large." }, { status: 413 });
    const data = JSON.parse(body);
    name = presetNames.find((candidate) => candidate === data?.name);
    if (!name) throw new Error("Choose Desktop or Mobile.");
    preset = parseRenderPreset(data.preset);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid preset." }, { status: 400 });
  }
  try {
    return Response.json(await saveCourtyardPreset(name, preset));
  } catch (error) {
    console.error("Could not write config/courtyard-presets.json.", error);
    return Response.json({ error: "Could not write config/courtyard-presets.json. See the dev server log." }, { status: 500 });
  }
}
