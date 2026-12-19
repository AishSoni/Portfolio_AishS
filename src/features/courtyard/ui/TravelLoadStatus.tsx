import { useSyncExternalStore } from "react";
import type { CourtyardLoading } from "../loading/courtyard-loading";

export default function TravelLoadStatus({ loading }: { loading: CourtyardLoading }) {
  useSyncExternalStore(loading.subscribe, loading.getVersion, loading.getVersion);
  if (!loading.groups.background.some((group) => loading.status(group) === "failed")) return null;
  return (
    <div className="courtyard-travel-status" role="alert">
      A Courtyard stretch could not load. <button type="button" onClick={() => loading.retryBackground()}>Retry</button>
    </div>
  );
}
