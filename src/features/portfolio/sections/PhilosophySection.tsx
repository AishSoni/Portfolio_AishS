import { useLayoutEffect, useRef } from "react";
import type { PortfolioSession } from "../session";
import { samplePhilosophyCue, samplePhilosophyWord } from "./philosophy/presentation";
import { philosophyCueColors, philosophyCueRanges } from "./philosophy/presets";
import "./philosophy-section.css";

function wrapWords(line: HTMLParagraphElement) {
  const existing = [...line.querySelectorAll<HTMLSpanElement>(".philosophy-word")];
  if (existing.length) return existing;

  const fragment = document.createDocumentFragment();
  const words: HTMLSpanElement[] = [];
  let word: HTMLSpanElement | undefined;

  // Published phrases contain only text, line breaks, and optional strong emphasis.
  for (const node of line.childNodes) {
    if (node.nodeName === "BR") {
      fragment.append(node.cloneNode());
      word = undefined;
      continue;
    }
    for (const part of node.textContent?.match(/\s+|\S+/gu) ?? []) {
      if (!part.trim()) {
        fragment.append(part);
        word = undefined;
        continue;
      }
      if (!word) {
        word = document.createElement("span");
        word.className = "philosophy-word";
        fragment.append(word);
        words.push(word);
      }
      if (node.nodeName === "STRONG") {
        const emphasis = document.createElement("strong");
        emphasis.textContent = part;
        word.append(emphasis);
      } else {
        word.append(part);
      }
    }
  }
  line.replaceChildren(fragment);
  return words;
}

export default function PhilosophySection({ session, title, html, visible }: {
  session: PortfolioSession;
  title: string;
  html: string;
  visible: boolean;
}) {
  const statement = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = statement.current;
    if (!section) return;
    const lines = [...section.querySelectorAll("p")];
    const wordsByLine = lines.map(wrapWords);
    const stop = session.rail.stopProgress("philosophy");
    const portrait = matchMedia("(orientation: portrait)");
    let previousProgress = -1;
    let previousPreset: typeof session.philosophyPresentation.Desktop | undefined;
    let active: HTMLParagraphElement | undefined;
    let previousEntrance = -1;

    const sync = (progress: number) => {
      const preset = session.philosophyPresentation[portrait.matches ? "Mobile" : "Desktop"];
      if (progress === previousProgress && preset === previousPreset) return;
      if (preset !== previousPreset) {
        lines.forEach((line, index) => {
          const cue = preset.cues[index];
          for (const [key] of philosophyCueRanges) {
            if (key !== "entrance" && key !== "exit") line.style.setProperty(`--cue-${key}`, String(cue[key]));
          }
          for (const [key] of philosophyCueColors) line.style.setProperty(`--cue-${key}`, cue[key]);
        });
      }
      previousProgress = progress;
      previousPreset = preset;
      section.dataset.atStop = String(progress === stop);

      const cue = samplePhilosophyCue(progress, stop, preset.cues);
      const line = cue === null ? undefined : lines[cue.index];
      if (line !== active) {
        active?.style.removeProperty("--cue-visible");
        line?.style.setProperty("--cue-visible", "1");
        active = line;
        previousEntrance = -1;
      }
      if (cue === null || !line) return;
      line.style.setProperty("--cue-exit", String(cue.exit));
      if (cue.enter === previousEntrance) return;
      previousEntrance = cue.enter;
      wordsByLine[cue.index].forEach((word, index, words) => {
        const sweep = samplePhilosophyWord(cue.enter, index, words.length);
        word.style.setProperty("--word-sweep", String(sweep));
        word.style.setProperty("--word-arc", String(Math.sin(Math.PI * sweep)));
      });
    };
    sync(session.rail.progress);
    session.syncPhilosophyPresentation = sync;
    return () => {
      active?.style.removeProperty("--cue-visible");
      session.syncPhilosophyPresentation = undefined;
    };
  }, [session, html]);

  return (
    <section ref={statement} className="philosophy-statement" aria-label={title}
      data-covered={!visible} aria-hidden={!visible} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
