import { useSyncExternalStore } from "react";
import type { PortfolioLoading } from "../loading/portfolio-loading";

export default function TravelLoadStatus({ loading }: { loading: PortfolioLoading }) {
  useSyncExternalStore(loading.subscribe, loading.getVersion, loading.getVersion);
  if (!loading.groups.background.some((group) => loading.status(group) === "failed")) return null;
  return (
    <div className="portfolio-travel-status" role="alert">
      Part of the scene could not load. <button type="button" onClick={() => loading.retryBackground()}>Retry</button>
    </div>
  );
}
