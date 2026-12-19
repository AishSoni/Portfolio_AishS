import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteLanguage, siteTitle } from "../site-constants";
import "./in-site-palette.css";
import "./site.css";

export const metadata: Metadata = {
  title: siteTitle,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={siteLanguage}>
      <body>{children}</body>
    </html>
  );
}
