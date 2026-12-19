import { connection } from "next/server";
import PortfolioClient from "../features/portfolio/PortfolioClient";
import { readCameraPresets } from "../server/camera-presets";
import { readPortfolioPresets } from "../server/portfolio-presets";
import { getPortfolioCopy } from "../server/published-content";

export default async function Page() {
  await connection();
  const [presets, cameraPresets] = await Promise.all([readPortfolioPresets(), readCameraPresets()]);
  return <PortfolioClient presets={presets} cameraPresets={cameraPresets} copy={getPortfolioCopy()} />;
}
