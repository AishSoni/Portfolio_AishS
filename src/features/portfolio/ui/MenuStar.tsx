const starRays = Array.from({ length: 8 }, (_, index) => index * 45);

export default function MenuStar() {
  return (
    <svg className="portfolio-menu-star" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {starRays.map((angle) => (
        <rect key={angle} x="29.2" y="4.5" width="5.6" height="24" rx="2.8"
          transform={`rotate(${angle} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="4.7" />
    </svg>
  );
}
