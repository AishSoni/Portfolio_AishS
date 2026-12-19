export default function Dialogue({ text }: { text: string }) {
  return <p className="courtyard-dialogue" role="status">{text}</p>;
}
