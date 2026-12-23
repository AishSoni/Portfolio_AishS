import type { KioskCopy } from "../../portfolio-copy";

const titleKeystroke = 75;
const bodyKeystroke = 42;
const titlePause = 300;
const readTime = 4800;
const backspace = 7;
const emptyPause = 320;
const cursorHalfPeriod = 350;

export interface KioskIntroductionFrame {
  greeting: string;
  introduction: string;
  fullIntroduction: string;
  cursor: boolean;
  activeIndex: number;
}

export function createKioskIntroduction(copy: KioskCopy) {
  const title = Array.from(copy.greeting);
  const leadInDuration = title.length * titleKeystroke + titlePause;
  const versions = copy.introductions.map((fullIntroduction) => {
    const body = Array.from(fullIntroduction);
    const eraseStart = body.length * bodyKeystroke + readTime;
    const duration = eraseStart + body.length * backspace + emptyPause;
    return { fullIntroduction, body, eraseStart, duration };
  });
  const loopDuration = versions.reduce((duration, version) => duration + version.duration, 0);
  const initial: KioskIntroductionFrame = {
    greeting: "", introduction: "", fullIntroduction: copy.introductions[0], cursor: false, activeIndex: 0,
  };
  let frame = initial;
  let leadIn = 0;
  let bodyClock = 0;
  let previousTitleLength = 0;
  let previousBodyLength = 0;
  const listeners = new Set<() => void>();

  return {
    copy,
    getSnapshot: () => frame,
    getInitialSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    advance(elapsedMs: number, reducedMotion: boolean) {
      const leadInStep = Math.min(elapsedMs, leadInDuration - leadIn);
      leadIn += leadInStep;
      bodyClock = (bodyClock + elapsedMs - leadInStep) % loopDuration;
      let time = bodyClock;
      let index = 0;
      while (time >= versions[index].duration) {
        time -= versions[index].duration;
        index++;
      }
      const { fullIntroduction, body, eraseStart } = versions[index];
      const titleLength = reducedMotion ? title.length : Math.min(title.length, Math.floor(leadIn / titleKeystroke));
      let bodyLength = body.length;
      if (!reducedMotion) {
        if (time < eraseStart) {
          bodyLength = Math.min(body.length, Math.floor(time / bodyKeystroke));
        } else {
          bodyLength = Math.max(0, body.length - Math.floor((time - eraseStart) / backspace));
        }
      }
      // Start the blink lit when erasure begins, even if the cursor went dark while reading.
      const cursorTime = time >= eraseStart ? time - eraseStart : time;
      const cursor = bodyLength > 0 && (reducedMotion || cursorTime % (2 * cursorHalfPeriod) < cursorHalfPeriod);
      if (frame.activeIndex === index && previousTitleLength === titleLength &&
          previousBodyLength === bodyLength && frame.cursor === cursor) return;
      previousTitleLength = titleLength;
      previousBodyLength = bodyLength;
      frame = {
        fullIntroduction, cursor, activeIndex: index,
        greeting: title.slice(0, titleLength).join(""),
        introduction: body.slice(0, bodyLength).join(""),
      };
      for (const listener of listeners) listener();
    },
  };
}

export type KioskIntroductionPlayback = ReturnType<typeof createKioskIntroduction>;
