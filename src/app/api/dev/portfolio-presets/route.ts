export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || process.env.PORTFOLIO_DEV_ENABLED !== "1") {
    return new Response(null, { status: 404 });
  }
  const { savePresets } = await import("./save-presets");
  return savePresets(request);
}
