"use client";

import { useEffect, useRef } from "react";
import "./gallery-loader.css";

const TIMING = {
  exit: 380,
  reducedExit: 1,
} as const;

const TIMELINE_GRACE_MS = 800;

export interface GalleryLoaderState {
  ready: boolean;
}

interface LoaderController {
  update(state: GalleryLoaderState): void;
  destroy(): void;
}

function createLoaderController(root: HTMLElement, notifyFinished: () => void): LoaderController {
  const find = <T extends HTMLElement>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Gallery loader markup is missing ${selector}`);
    return element;
  };

  const mark = find(".portfolio-gallery-mark");
  const video = find<HTMLVideoElement>(".portfolio-gallery-video");

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  let ready = false;
  let active = true;
  let leaving = false;
  let exitAnimation: Animation | undefined;

  // Clear inline styles left by a previous effect run (React Strict Mode mounts twice).
  root.dataset.phase = "boot";
  root.style.opacity = "";
  mark.removeAttribute("data-playing");
  video.muted = true;
  video.playsInline = true;

  const onPlaying = () => {
    mark.dataset.playing = "";
  };

  if (!reduced) {
    video.addEventListener("playing", onPlaying, { once: true });
    video.src = "/loaders/artistozero.mp4";
    try {
      void Promise.resolve(video.play()).catch(() => undefined);
    } catch {
      // Playback can be unavailable (for example in test DOMs); the still stays visible.
    }
  }

  const later = (ms: number) => new Promise<void>((resolve) => {
    const id = setTimeout(() => {
      timeouts.delete(id);
      resolve();
    }, ms);
    timeouts.add(id);
  });

  async function exit() {
    if (leaving || !active) return;
    leaving = true;
    root.dataset.phase = "exit";
    const duration = reduced ? TIMING.reducedExit : TIMING.exit;

    if (typeof root.animate === "function") {
      exitAnimation = root.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration,
        easing: "cubic-bezier(.65,0,.28,1)",
        fill: "forwards",
      });
      // Hidden tabs can stall animations; never strand the host.
      await Promise.race([
        exitAnimation.finished.catch(() => undefined),
        later(duration + TIMELINE_GRACE_MS),
      ]);
      if (!active) return;
      root.style.opacity = "0";
      exitAnimation.cancel();
      exitAnimation = undefined;
    } else {
      root.style.opacity = "0";
    }

    video.pause();
    if (active) notifyFinished();
  }

  return {
    update(next) {
      ready = Boolean(next.ready);
      if (!active || leaving || !ready) return;
      void exit();
    },
    destroy() {
      if (!active) return;
      active = false;
      video.removeEventListener("playing", onPlaying);
      video.pause();
      exitAnimation?.cancel();
      exitAnimation = undefined;
      for (const id of timeouts) clearTimeout(id);
      timeouts.clear();
    },
  };
}

export default function GalleryLoader({ ready, onFinished }: {
  ready: boolean;
  onFinished: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const controller = useRef<LoaderController | null>(null);
  const finished = useRef(onFinished);

  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const instance = createLoaderController(element, () => finished.current());
    controller.current = instance;
    return () => {
      controller.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => {
    controller.current?.update({ ready });
  }, [ready]);

  return (
    <div className="portfolio-loader portfolio-loader-gallery" ref={root} data-phase="boot">
      <span className="portfolio-visually-hidden" role="status">Loading the gallery…</span>
      <div className="portfolio-gallery-mark" aria-hidden="true">
        <img className="portfolio-gallery-image" src="/loaders/artistozero.webp" alt="" />
        <video className="portfolio-gallery-video" muted playsInline aria-hidden="true" />
      </div>
    </div>
  );
}
