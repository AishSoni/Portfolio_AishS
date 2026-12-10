import type { CourtyardState } from "./courtyard-store";

export default function BaseLoadingStatus({
  status,
  message,
  retry,
}: Pick<CourtyardState, "status" | "message"> & { retry: () => void }) {
  if (status === "ready") return null;

  return (
    <div className="base-status">
      <p role={status === "failed" ? "alert" : "status"}>{message}</p>
      {status === "failed" && <button onClick={retry}>Retry</button>}
    </div>
  );
}
