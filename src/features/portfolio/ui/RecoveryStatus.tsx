export default function RecoveryStatus({ message }: { message: string }) {
  return <p className="courtyard-recovery" role="status">{message || "Restoring the Courtyard…"}</p>;
}
