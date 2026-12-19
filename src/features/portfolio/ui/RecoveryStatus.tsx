export default function RecoveryStatus({ message }: { message: string }) {
  return <p className="portfolio-recovery" role="status">{message || "Restoring the portfolio…"}</p>;
}
