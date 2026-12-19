import { connection } from "next/server";
import CourtyardClient from "../features/courtyard/CourtyardClient";
import { readCameraPresets } from "../server/camera-presets";
import { readCourtyardPresets } from "../server/courtyard-presets";
import { getCourtyardCopy } from "../server/published-content";

export default async function Page() {
  await connection();
  const [presets, cameraPresets] = await Promise.all([readCourtyardPresets(), readCameraPresets()]);
  return <CourtyardClient presets={presets} cameraPresets={cameraPresets} copy={getCourtyardCopy()} />;
}
