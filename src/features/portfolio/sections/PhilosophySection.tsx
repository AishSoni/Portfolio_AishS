import { useLayoutEffect, useRef } from "react";
import type { PortfolioSession } from "../session";
import { samplePhilosophyCue, samplePhilosophyWord } from "./philosophy/presentation";
import {
  philosophyBodyColors, philosophyBodyContrast, philosophyBodyLayout, philosophyCueColors, philosophyCueRanges,
  philosophyHeadlineContrast,
} from "./philosophy/presets";
import "./philosophy-section.css";

function wrapWords(line: HTMLHeadingElement) {
  const existing = [...line.querySelectorAll<HTMLSpanElement>(".philosophy-word")];
  if (existing.length) return existing;

  const fragment = document.createDocumentFragment();
  const words: HTMLSpanElement[] = [];
  let word: HTMLSpanElement | undefined;

  // Keep the inline emphasis and punctuation with the word they belong to.
  for (const node of line.childNodes) {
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
      if (node.nodeName === "EM" || node.nodeName === "STRONG") {
        const emphasis = document.createElement(node.nodeName.toLowerCase());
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
    const shots = [...section.querySelectorAll<HTMLElement>(":scope > section")].map((frame) => ({
      frame,
      heading: frame.querySelector("h3")!,
      prose: frame.querySelector<HTMLDivElement>(".philosophy-prose")!,
    }));
    const wordsByShot = shots.map(({ heading }) => wrapWords(heading));
    const stop = session.rail.stopProgress("philosophy");
    const portrait = matchMedia("(orientation: portrait)");
    let previousProgress = -1;
    let previousPreset: typeof session.philosophyPresentation.Desktop | undefined;
    let active: Element | undefined;
    let previousEntrance = -1;

    const sync = (progress: number) => {
      const preset = session.philosophyPresentation[portrait.matches ? "Mobile" : "Desktop"];
      if (progress === previousProgress && preset === previousPreset) return;
      if (preset !== previousPreset) {
        const { headline, body } = preset.contrast;
        section.style.setProperty("--cue-glow", String(headline.glow));
        section.style.setProperty("--cue-accent", headline.accent);
        shots.forEach(({ heading, prose }, index) => {
          const cue = preset.cues[index];
          for (const [key] of philosophyCueRanges) {
            if (key === "entrance" || key === "exit") continue;
            heading.style.setProperty(`--cue-${key}`, String(cue[key]));
          }
          for (const [key] of [...philosophyHeadlineContrast, ...philosophyCueColors]) {
            if (key !== "glow" && key !== "accent") heading.style.setProperty(`--cue-${key}`, String(headline[key]));
          }
          for (const [key] of philosophyBodyLayout) {
            prose.style.setProperty(`--cue-${key}`, String(cue.body[key]));
          }
          for (const [key] of [...philosophyBodyContrast, ...philosophyBodyColors]) {
            prose.style.setProperty(`--cue-${key}`, String(body[key]));
          }
        });
      }
      previousProgress = progress;
      previousPreset = preset;

      const cue = samplePhilosophyCue(progress, stop, preset.cues);
      const shot = cue === null ? undefined : shots[cue.index];
      if (shot?.frame !== active) {
        active?.removeAttribute("data-active");
        shot?.frame.setAttribute("data-active", "");
        active = shot?.frame;
        previousEntrance = -1;
      }
      if (cue === null || !shot) return;
      section.style.setProperty("--cue-exit", String(cue.exit));
      if (cue.enter === previousEntrance) return;
      previousEntrance = cue.enter;
      shot.prose.style.setProperty("--body-enter", String(cue.paragraph));
      wordsByShot[cue.index].forEach((word, index, words) => {
        const sweep = samplePhilosophyWord(cue.enter, index, words.length);
        word.style.setProperty("--word-sweep", String(sweep));
        word.style.setProperty("--word-arc", String(Math.sin(Math.PI * sweep)));
      });
    };
    sync(session.rail.progress);
    session.syncPhilosophyPresentation = sync;
    return () => {
      active?.removeAttribute("data-active");
      session.syncPhilosophyPresentation = undefined;
    };
  }, [session, html]);

  return (
    <section ref={statement} className="philosophy-statement" aria-label={title}
      data-covered={!visible} aria-hidden={!visible} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
