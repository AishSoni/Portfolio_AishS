"use client";

import type { PortfolioLoading } from "../loading/portfolio-loading";
import GalleryLoader from "./GalleryLoader";
import PortfolioLoader from "./PortfolioLoader";

export function GalleryLoadingScreen({ ready, onCleared }: {
  ready: boolean;
  onCleared: () => void;
}) {
  return <GalleryLoader ready={ready} onFinished={onCleared} />;
}

export default GalleryLoadingScreen;

export function PortfolioLoadingScreen({ loading, rendered, swipeReady, replay, target, onCleared }: {
  loading?: PortfolioLoading;
  rendered: boolean;
  swipeReady: boolean;
  replay: boolean;
  target?: () => DOMRect | null;
  onCleared: () => void;
}) {
  const waitForSwipe = loading?.requiresSwipeReady;
  const ready = rendered && (replay || !waitForSwipe || swipeReady);
  return <PortfolioLoader ready={ready} direct={loading?.directEntry && !replay}
    target={target} onFinished={onCleared} />;
}
