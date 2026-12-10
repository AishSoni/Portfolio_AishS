import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./site.css";

export const metadata: Metadata = {
  title: "Aish Soni — The Courtyard",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
