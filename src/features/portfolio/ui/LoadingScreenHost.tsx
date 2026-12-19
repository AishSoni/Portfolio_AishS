"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PortfolioLoading } from "../loading/portfolio-loading";

const idle = () => 0;
const noSubscription = () => () => {};
const progressByStatus = { pending: 0, loading: 0.15, prepared: 0.7, ready: 1, failed: 0 };
const loaderMarkup = { portfolio: "/loaders/portfolio.html", gallery: "/loaders/gallery.html" };

export default function LoadingScreenHost({ screen, progress, ready, direct = false, onCleared }: {
  screen: keyof typeof loaderMarkup;
  progress: number;
  ready: boolean;
  direct?: boolean;
  onCleared: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: "loader-state", progress, ready, direct }, "*");
  }, [progress, ready, direct]);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (!frame.current?.contentWindow || event.source !== frame.current.contentWindow) return;
      if (event.data?.type === "loader-mounted") send();
      if (event.data?.type === "loader-finished" && ready) onCleared();
    }
    window.addEventListener("message", receive);
    send();
    return () => window.removeEventListener("message", receive);
  }, [onCleared, ready, send]);

  return (
    <div className="portfolio-loader">
      <span className="portfolio-visually-hidden" role="status">Loading {screen === "portfolio" ? "the portfolio" : "the gallery"}…</span>
      <iframe ref={frame} src={loaderMarkup[screen]} title={`${screen} loading screen`}
        sandbox="allow-scripts" tabIndex={-1} aria-hidden="true" data-loaded={loaded || undefined}
        onLoad={() => { setLoaded(true); send(); }} />
    </div>
  );
}

export function PortfolioLoadingScreen({ loading, rendered, swipeReady, replay, onCleared }: {
  loading?: PortfolioLoading;
  rendered: boolean;
  swipeReady: boolean;
  replay: boolean;
  onCleared: () => void;
}) {
  useSyncExternalStore(loading?.subscribe ?? noSubscription, loading?.getVersion ?? idle, idle);
  const groups = loading?.groups.entry ?? [];
  const progress = groups.reduce((sum, group) => sum + progressByStatus[loading!.status(group)], 0) / (groups.length || 1);
  const waitForSwipe = loading?.requiresSwipeReady && !loading.directEntry;
  const ready = rendered && (replay || !waitForSwipe || swipeReady);
  return <LoadingScreenHost screen="portfolio" progress={ready ? 1 : Math.min(progress, 0.93)}
    ready={ready} direct={loading?.directEntry && !replay} onCleared={onCleared} />;
}
