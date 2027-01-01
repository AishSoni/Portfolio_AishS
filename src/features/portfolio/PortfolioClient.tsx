"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { PortfolioCopy } from "./portfolio-copy";
import type { CameraPresets } from "./camera-presets";
import type { KioskPresets } from "./kiosk-presets";
import PortfolioCanvas from "./PortfolioCanvas";
import { canvasRetryDelayMs, canvasRetryLimit } from "./canvas-constants";
import { mobilePresetQuery } from "./portfolio-constants";
import { createPortfolioStore } from "./portfolio-store";
import { loadRenderSettings, type RenderPresets } from "./render-presets";
import { PortfolioLoading } from "./loading/portfolio-loading";
import { explicitSectionEntry, resolveSectionEntry } from "./navigation/section-entry";
import { JourneyHistory } from "./navigation/journey-history";
import { PortfolioSession } from "./session";
import type { LoadCapture } from "./dev/load-benchmark";
import { PortfolioLoadingScreen } from "./ui/LoadingScreenHost";
import StartupFailure from "./ui/StartupFailure";
import Navbar from "./ui/Navbar";
import ConfirmationDialog from "./ui/ConfirmationDialog";
import ResumePanel from "./ui/ResumePanel";
import ResumeDocumentView from "./ui/ResumeDocumentView";
import WriteUpView from "./ui/WriteUpView";
import WorldCursor from "./ui/WorldCursor";
import TravelLoadStatus from "./ui/TravelLoadStatus";
import RecoveryStatus from "./ui/RecoveryStatus";
import KioskSection from "./sections/KioskSection";
import PhilosophySection from "./sections/PhilosophySection";
import SelectedWorkSection from "./sections/SelectedWorkSection";
import ProjectWriteUp from "./sections/selected-work/ProjectWriteUp";
import { projectSlots } from "./sections/selected-work/content";
import SurfaceHandoff from "./transitions/SurfaceHandoff";
import type { PhilosophyPresets } from "./sections/philosophy/presets";
import { createKioskIntroduction } from "./sections/kiosk/kiosk-introduction";
import "./ui/portfolio-ui.css";

const dev = process.env.PORTFOLIO_DEV_ENABLED === "1";
const Dashboard = dev
  ? dynamic(() => import("./dev/PerformanceDashboard"), { ssr: false })
  : null;
const LoadDashboard = dev
  ? dynamic(() => import("./dev/LoadTimeDashboard"), { ssr: false })
  : null;

type Boot = { loading: PortfolioLoading; capture?: LoadCapture; startSession: () => Promise<PortfolioSession> };

export default function PortfolioClient({ presets, cameraPresets, kioskPresets, philosophyPresets, copy }: {
  presets: RenderPresets;
  cameraPresets: CameraPresets;
  kioskPresets: KioskPresets;
  philosophyPresets: PhilosophyPresets;
  copy: PortfolioCopy;
}) {
  const [store] = useState(createPortfolioStore);
  const [introduction] = useState(() => createKioskIntroduction(copy.kiosk));
  const {
    status, message, section, contextVersion, loaderCleared, swipeReady, confirmation, resume, view, returning,
    kioskActive, kioskTextOnGlass, kioskScrollLocked, kioskVerticalHold, philosophyVisit,
    selectedWorkActive, surfaceTransition, resumeDocument,
  } = useStore(store);
  const [session, setSession] = useState<PortfolioSession>();
  const [loading, setLoading] = useState<PortfolioLoading>();
  const [capture, setCapture] = useState<LoadCapture>();
  const [homeHash, setHomeHash] = useState("");
  const [replay, setReplay] = useState(false);
  const [devMenusHidden, setDevMenusHidden] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [waitingForCanvasRetry, setWaitingForCanvasRetry] = useState(false);
  const canvasRetries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boot = useRef<Boot | null>(null);
  const firstReveal = useRef(false);
  const world = useRef<HTMLDivElement>(null);
  const navMark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (session) return;
    let active = true;
    async function startPortfolio() {
      if (!boot.current) {
        const start = dev ? performance.now() : 0;
        const benchmark = dev ? await import("./dev/load-benchmark") : undefined;
        if (!active) return;
        const destination = resolveSectionEntry(location.hash);
        const defaultPreset = matchMedia(mobilePresetQuery).matches ? "Mobile" : "Desktop";
        const run = benchmark?.takeLoadBenchmark(destination);
        const preset = run?.preset ?? defaultPreset;
        const settings = run?.settings ?? loadRenderSettings(presets[preset]);
        const cameraPreset = run?.cameraPreset ?? defaultPreset;
        const camera = run?.camera ?? cameraPresets[cameraPreset];
        const fixtures = dev && process.env.NEXT_PUBLIC_PORTFOLIO_PORTRAIT_FIXTURES === "1";
        const strategy = run?.strategy ?? benchmark?.selectedLoadingStrategy();
        const loading = new PortfolioLoading(destination, settings.bakedLighting, strategy, fixtures,
          explicitSectionEntry(location.hash) !== undefined);
        const capture = benchmark?.createLoadCapture(loading, store, { start, preset, settings, cameraPreset, camera, fixtures, run });
        boot.current = {
          loading,
          capture,
          async startSession() {
            const assets = await loading.loadEntry();
            return new PortfolioSession(assets, store, presets, cameraPresets, kioskPresets, philosophyPresets, defaultPreset,
              loading, preset, settings, camera);
          },
        };
      }
      const { startSession, capture, loading } = boot.current;
      setLoading(loading);
      if (capture) setCapture(capture);
      const started = await startSession();
      if (!active) return;
      capture?.attach(started);
      setSession(started);
    }
    void startPortfolio().catch((error: unknown) => {
      if (!active) return;
      console.error(error);
      store.setState({ status: "failed", message: "The portfolio could not load. Check your connection and retry." });
    });
    return () => { active = false; };
  }, [attempt, presets, cameraPresets, kioskPresets, philosophyPresets, session, store]);
  useEffect(() => () => capture?.dispose(), [capture]);

  useEffect(() => {
    if (!dev) return;
    function toggleMenus(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.shiftKey || event.ctrlKey || event.altKey ||
          event.metaKey || event.key.toLowerCase() !== "m") return;
      const focus = document.activeElement;
      if (focus instanceof HTMLElement &&
          (focus.isContentEditable ||
            focus.closest("input, textarea, select, [data-portfolio-dashboard], [data-portfolio-camera-controls]"))) return;
      setDevMenusHidden((hidden) => !hidden);
      event.preventDefault();
    }
    window.addEventListener("keydown", toggleMenus);
    return () => window.removeEventListener("keydown", toggleMenus);
  }, []);

  useEffect(() => {
    if (!session) return;
    const journey = new JourneyHistory(setHomeHash);
    session.journey = journey;
    if (dev) session.replayLoader = () => {
      if (capture?.armedAndRecording() || !session.acceptsWorldInput) return false;
      session.holdInput();
      store.setState({ loaderCleared: false });
      setReplay(true);
      return true;
    };
    return () => {
      session.journey = undefined;
      session.replayLoader = undefined;
      journey.dispose();
    };
  }, [capture, session, store]);

  const finishLoader = useCallback(() => {
    const state = store.getState();
    if (!session || state.loaderCleared || state.status !== "ready") return;
    if (!replay && session.loading.requiresSwipeReady && !state.swipeReady) return;
    store.setState({ loaderCleared: true });
    setReplay(false);
    if (!dev) session.journey?.setExitGuard(true);
    if (firstReveal.current) return;
    firstReveal.current = true;
    session.loading.record?.({ type: "loader-cleared" });
    session.loading.record?.({ type: "revealed" });
    session.loading.loadBackground();
  }, [session, store, replay]);

  const readNavMark = useCallback(() => navMark.current?.getBoundingClientRect() ?? null, []);
  const readCursorTarget = useCallback(() => session?.readHitTarget?.() ?? null, [session]);
  useEffect(() => () => clearTimeout(retryTimer.current), []);

  const failCanvasStartup = useCallback((message = "WebGL could not start. Retry to open the portfolio.") => {
    const { status } = store.getState();
    if (retryTimer.current !== undefined || status === "failed") return;
    if (status === "ready" || canvasRetries.current >= canvasRetryLimit) {
      store.setState({ status: "failed", message });
      return;
    }

    canvasRetries.current++;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = undefined;
      setAttempt((value) => value + 1);
      setWaitingForCanvasRetry(false);
    }, canvasRetryDelayMs);
    setWaitingForCanvasRetry(true);
    store.setState({ status: "loading", message: "Loading the portfolio…" });
  }, [store]);

  const retry = () => {
    canvasRetries.current = 0;
    store.setState({ status: "loading", message: "Loading the portfolio…", loaderCleared: false });
    const request = session?.atKiosk && session.loading.status("kiosk-portraits") === "failed"
      ? session.loading.requestPortraits()
      : session?.loading.destination === "philosophy" && session.loading.status("philosophy") === "failed"
        ? session.loading.requestPhilosophy()
        : session?.loading.destination === "selected-work" && session.loading.status("selected-work") === "failed"
          ? session.loading.requestSelectedWork()
          : undefined;
    if (request) {
      void request.then(() => {
        setAttempt((value) => value + 1);
      }).catch((error: unknown) => {
        console.error(error);
        store.setState({ status: "failed", message: "The destination could not load. Retry to open the portfolio." });
      });
      return;
    }
    setAttempt((value) => value + 1);
  };

  const visible = status === "ready" && loaderCleared;
  const worldActive = visible && !confirmation && !resume && !view && !returning && !surfaceTransition;
  const philosophy = session?.loading.philosophy?.statement;
  const selectedWork = session?.loading.selectedWork?.copy;
  const openSlot = view?.kind === "write-up" && view.editorial && selectedWork
    ? projectSlots.find((slot) => selectedWork.slots[slot].id === view.contentId)
    : undefined;
  const openProject = openSlot && selectedWork?.slots[openSlot];
  const closeView = useCallback(() => session?.journey?.close(), [session]);
  const openContact = () => session?.openContact();
  const openResume = () => session?.openResume(matchMedia("(max-width: 767px)").matches);
  return (
    <main className={devMenusHidden ? "portfolio dev-menus-hidden" : "portfolio"}>
      <div className="portfolio-world" ref={world} inert={!worldActive}>
        {session && !waitingForCanvasRetry && (
          <PortfolioCanvas key={attempt} attempt={attempt + 1} session={session} world={world}
            failStartup={failCanvasStartup} introduction={introduction} />
        )}
      </div>
      <WorldCursor world={world} section={section} active={worldActive} readTarget={readCursorTarget} />
      {worldActive && swipeReady && kioskActive && session && (
        <KioskSection introduction={introduction} session={session} textOnGlass={kioskTextOnGlass}
          locked={kioskScrollLocked} verticalHold={kioskVerticalHold} />
      )}
      {philosophyVisit !== null && philosophy && session && (
        <PhilosophySection key={philosophyVisit} session={session} visible={worldActive} {...philosophy} />
      )}
      {selectedWork && session && <SelectedWorkSection session={session} copy={selectedWork}
        active={worldActive && selectedWorkActive} />}
      {surfaceTransition && <SurfaceHandoff transition={surfaceTransition} />}
      {status === "failed" && <StartupFailure message={message} email={copy.email} retry={retry} />}
      {status === "recovering" && loaderCleared && !view && !resume && <RecoveryStatus message={message} />}
      {status !== "failed" && !loaderCleared && <PortfolioLoadingScreen key={contextVersion} loading={loading}
        rendered={status === "ready"} swipeReady={swipeReady} replay={replay} target={readNavMark}
        onCleared={finishLoader} />}
      {status === "ready" && session && <Navbar section={section} homeHash={homeHash} pending={!loaderCleared}
        markRef={navMark} contact={openContact} resume={openResume} />}
      {visible && session && <TravelLoadStatus loading={session.loading} />}
      {loaderCleared && status !== "failed" && session && <>
        {view?.kind === "write-up" && view.contentId && (openSlot && openProject && view.editorial
          ? <ProjectWriteUp key={openProject.id} id={openProject.id} slot={openSlot} title={openProject.title}
            preview={openProject.preview} {...view.editorial} close={closeView}
            homeHash={homeHash} contact={openContact} resume={openResume}
            surfaceReturn={surfaceTransition?.isReturning ? surfaceTransition : undefined} />
          : <WriteUpView key={view.contentId} id={view.contentId} title={view.title} close={closeView} />)}
        {confirmation && <ConfirmationDialog title={copy.contactTitle} prompt={copy.contactPrompt}
          onAnswer={(confirmed) => session.confirmContact(confirmed)} />}
        {resume && <ResumePanel close={() => session.closeResume()}
          view={() => session.openResumeDocument()} />}
        {(view?.kind === "resume" || resumeDocument) && <ResumeDocumentView close={closeView} />}
      </>}
      {Dashboard && session && (loaderCleared || firstReveal.current || status === "failed") &&
        <Dashboard session={session} loadCapture={capture} />}
      {LoadDashboard && capture && <LoadDashboard capture={capture} />}
    </main>
  );
}
