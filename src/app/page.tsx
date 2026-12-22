import { connection } from "next/server";
import PortfolioClient from "../features/portfolio/PortfolioClient";
import { readCameraPresets } from "../server/camera-presets";
import { readKioskPresets } from "../server/kiosk-presets";
import { readPortfolioPresets } from "../server/portfolio-presets";
import { getPortfolioCopy } from "../server/published-content";

export default async function Page() {
  await connection();
  const [presets, cameraPresets, kioskPresets] = await Promise.all([
    readPortfolioPresets(), readCameraPresets(), readKioskPresets(),
  ]);
  return <PortfolioClient presets={presets} cameraPresets={cameraPresets} kioskPresets={kioskPresets} copy={getPortfolioCopy()} />;
}
