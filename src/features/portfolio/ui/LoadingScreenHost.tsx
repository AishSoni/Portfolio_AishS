"use client";

import { useSyncExternalStore } from "react";
import type { PortfolioLoading } from "../loading/portfolio-loading";
import GalleryLoader from "./GalleryLoader";
import PortfolioLoader from "./PortfolioLoader";

const idle = () => 0;
const noSubscription = () => () => {};
const progressByStatus = { pending: 0, loading: 0.15, prepared: 0.7, ready: 1, failed: 0 };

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
  useSyncExternalStore(loading?.subscribe ?? noSubscription, loading?.getVersion ?? idle, idle);
  const groups = loading?.groups.entry ?? [];
  const progress = groups.reduce((sum, group) => sum + progressByStatus[loading!.status(group)], 0) / (groups.length || 1);
  const waitForSwipe = loading?.requiresSwipeReady && !loading.directEntry;
  const ready = rendered && (replay || !waitForSwipe || swipeReady);
  return <PortfolioLoader progress={ready ? 1 : Math.min(progress, 0.93)}
    ready={ready} direct={loading?.directEntry && !replay} target={target} onFinished={onCleared} />;
}
