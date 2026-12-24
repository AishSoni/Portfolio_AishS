"use client";

import { useState, useSyncExternalStore } from "react";
import { loadingStrategyLabels } from "../loading/loading-presets";
import type { LoadCapture } from "./load-benchmark";
import "./performance.css";

const ms = (value: number | null) => value === null ? "—" : `${value.toFixed(1)} ms`;
const bytes = (value: number | null) => value === null ? "Unavailable" : `${value.toLocaleString()} B`;

export default function LoadTimeDashboard({ capture }: { capture: LoadCapture }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="perf-panel perf-load perf-dashboard" data-portfolio-dashboard
      onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Portfolio load times</summary>
      {open && <LoadTimeReport capture={capture} />}
    </details>
  );
}

function LoadTimeReport({ capture }: { capture: LoadCapture }) {
  useSyncExternalStore(capture.subscribe, capture.getVersion, capture.getVersion);
  const report = capture.report();
  const { milestones, waterfall, travel } = report;
  const maxTime = Math.max(1, ...waterfall.map(({ end }) => end ?? 0));
  const nav = waterfall.find(({ kind }) => kind === "document");

  function exportReport() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(capture.report(), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `portfolio-load-${report.id ?? "observation"}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <>
      <p>{loadingStrategyLabels[report.strategy]} · {report.destination} · {report.preset} · {report.mode} · {report.status}</p>
      {report.reason && <p role="status">{report.reason}</p>}
      <p>Cache: {report.conditions.cache} · Network: {report.conditions.network} · Portraits: {report.portraits}</p>
      <p>Viewport: {report.device.viewport.width} × {report.device.viewport.height} · DPR {report.device.viewport.dpr}</p>
      <h2>Entry timeline</h2>
      <dl>
        <dt>Document first byte / end</dt><dd>{ms(nav?.firstByte ?? null)} / {ms(nav?.end ?? null)}</dd>
        <dt>Client runtime</dt><dd>{ms(report.clientRuntime)}</dd>
        <dt>Scene assets prepared</dt><dd>{ms(milestones.openingAssets)}</dd>
        <dt>First rendered view</dt><dd>{ms(milestones.firstView)}</dd>
        <dt>Journey controls enabled</dt><dd>{ms(milestones.controls)}</dd>
        <dt>View revealed</dt><dd>{ms(milestones.reveal)}</dd>
        {report.destination === "kiosk" ? <>
          <dt>Natural / solarpunk texture</dt><dd>{ms(milestones.natural)} / {ms(milestones.solarpunk)}</dd>
          <dt>Full swipe / initials cleared</dt><dd>{ms(milestones.swipe)} / {ms(milestones.loader)}</dd>
          <dt>First usable hero</dt><dd>{milestones.hero === null ? "Unavailable" : ms(milestones.hero)}</dd>
        </> : <>
          <dt>Direct section ready view</dt><dd>{ms(milestones.direct)}</dd>
        </>}
      </dl>
      <h2>Full main journey: Pending</h2>
      <p>Awaiting {[...milestones.pending, ...report.fullJourneyPending].join(", ")}.</p>
      {milestones.requiredAssetsReady !== null && <p>Implemented asset groups ready at {ms(milestones.requiredAssetsReady)}.</p>}
      {travel && <p>
        Planned: {travel.itinerary.join(" → ")}. Reached: {travel.visits.map(({ stop, at }) => `${stop} (${ms(at)})`).join(" → ") || "none"}.
        {travel.speed !== null && ` Pace: ${travel.speed} m/s.`}
        {travel.lastPosition !== null && ` Last rail position: ${(travel.lastPosition * 100).toFixed(2)}%.`}
      </p>}
      <details>
        <summary>Group readiness and holds</summary>
        {milestones.groups.map((group) => (
          <div key={group.group}>
            <p><strong>{group.group}</strong> · {group.status} · Requested {ms(group.requested)} · Ready {ms(group.ready)}</p>
            <ul>
              {report.events.filter((event) => "group" in event && event.group === group.group && event.type !== "request").map((event, index) => (
                <li key={index}>
                  {ms(event.at)} · {event.type}
                  {"asset" in event && event.asset && ` · ${event.asset}`}
                  {"position" in event && ` · at ${(event.position * 100).toFixed(2)}%`}
                  {"url" in event && event.url && ` · ${new URL(event.url).pathname}`}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
      <details>
        <summary>Request waterfall ({waterfall.length})</summary>
        <ol className="perf-load-resources">
          {waterfall.map((request, index) => (
            <li key={index}>
              <strong>{new URL(request.url).pathname}</strong> · {request.kind} · {request.groups.join(", ") || "shell / unassigned"}
              <br />
              Start / first byte / end: {ms(request.start)} / {ms(request.firstByte)} / {ms(request.end)}
              <br />
              Transfer / payload: {bytes(request.transferBytes)} / {bytes(request.encodedBytes)} · {request.transfer}
              {request.sanityLookupMs !== null && <> · Sanity lookup: {ms(request.sanityLookupMs)}</>}
              {request.end !== null && <span className="perf-waterfall" aria-hidden="true">
                <span style={{ left: `${100 * request.start / maxTime}%`, width: `${100 * (request.end - request.start) / maxTime}%` }} />
              </span>}
            </li>
          ))}
        </ol>
      </details>
      <div className="perf-actions"><button onClick={exportReport}>Download load report (JSON)</button></div>
    </>
  );
}
