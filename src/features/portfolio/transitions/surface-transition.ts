import type { ReactNode } from "react";
import { Vector2, type PerspectiveCamera } from "three";
import type { CameraPose, RailController } from "../rail/controller";
import { projectSurface, surfaceTransform, type SurfaceGeometry } from "./surface-geometry";

export interface SurfacePresentation {
  geometry: SurfaceGeometry;
  image?: string;
  opening: ReactNode;
  approach?: "fill-height";
  cornerRadius?: string;
}

interface SurfaceFrame {
  transform?: string;
  imageOpacity: number;
  openingOpacity: number;
  roundness: number;
}

const approachSeconds = 0.68;
const expandSeconds = 0.44;
const alignedFadeSeconds = 0.28;
const fadeSeconds = 0.18;
const cubic = (amount: number) => amount * amount * (3 - 2 * amount);
const clamp = (amount: number) => Math.max(0, Math.min(1, amount));

/** The same transition can use a monitor, paper, or any other rectangular source. */
export class SurfaceTransition {
  private approached = 0;
  private transferred = 0;
  private destination?: CameraPose;
  private frame?: SurfaceFrame;
  private paint?: (frame: SurfaceFrame) => void;
  private paintReturn?: (opacity: number) => void;
  private reducedMotion: boolean;
  private reversing = false;

  constructor(
    readonly presentation: SurfacePresentation, private readonly origin: CameraPose, reducedMotion: boolean,
  ) {
    this.reducedMotion = reducedMotion;
  }

  connect(paint: (frame: SurfaceFrame) => void) {
    this.paint = paint;
    if (this.frame) paint(this.frame);
    return () => { this.paint = undefined; };
  }

  connectReturn(paint: (opacity: number) => void) {
    this.paintReturn = paint;
    paint(this.frame?.openingOpacity ?? 1);
    return () => { this.paintReturn = undefined; };
  }

  get isReturning() { return this.reversing; }

  reverse() { this.reversing = true; }

  advanceCamera(rail: RailController, seconds: number, reducedMotion: boolean) {
    this.reducedMotion ||= reducedMotion;
    if (this.reversing) {
      if (this.reducedMotion) this.approached = 0;
      else if (this.transferred === 0) this.approached = clamp(this.approached - seconds / approachSeconds);
      rail.applyLocalPose(this.origin, this.destination, cubic(this.approached));
    } else if (!this.reducedMotion && this.presentation.approach === "fill-height") {
      this.destination ??= rail.frameSurface(this.origin, this.presentation.geometry());
      if (!this.destination) return;
      this.approached = clamp(this.approached + seconds / approachSeconds);
      rail.applyLocalPose(this.origin, this.destination, cubic(this.approached));
    }
  }

  /** Called after rendering the source. Returns true after the final opening or return frame. */
  transfer(camera: PerspectiveCamera, width: number, height: number, seconds: number) {
    if (!this.paint || (this.reversing && !this.paintReturn) ||
      (!this.reversing && !this.reducedMotion && this.destination && this.approached < 1)) return false;
    // A physically framed screen is already the right size: keep its live pixels in place.
    const quad = !this.reducedMotion && !this.destination && this.presentation.image
      ? projectSurface(this.presentation.geometry(), camera, width, height)
      : undefined;
    const t = this.transferred;
    let transform: string | undefined;
    if (quad) {
      const mix = cubic(t);
      const [a, b, c, d] = quad;
      transform = surfaceTransform([
        a.lerp(new Vector2(), mix), b.lerp(new Vector2(width, 0), mix),
        c.lerp(new Vector2(width, height), mix), d.lerp(new Vector2(0, height), mix),
      ], width, height);
    }
    const openingOpacity = transform ? cubic(clamp((t - 0.26) / 0.74)) : cubic(t);
    this.frame = { transform, openingOpacity, imageOpacity: transform ? 1 - openingOpacity : 0, roundness: 1 - cubic(t) };
    this.paint(this.frame);
    this.paintReturn?.(openingOpacity);
    const duration = transform ? expandSeconds : (this.destination && !this.reducedMotion ? alignedFadeSeconds : fadeSeconds);
    this.transferred = clamp(t + (this.reversing ? -1 : 1) * seconds / duration);
    return this.reversing ? t === 0 && this.approached === 0 : t === 1;
  }
}
