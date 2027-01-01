import type { ReactNode } from "react";
import { Vector2, type PerspectiveCamera } from "three";
import type { CameraPose, RailController } from "../rail/controller";
import { projectSurface, surfaceTransform, type SurfaceGeometry } from "./surface-geometry";

export interface SurfacePresentation {
  geometry: SurfaceGeometry;
  image: string;
  opening: ReactNode;
  approachMeters?: number;
  cornerRadius?: string;
}

interface SurfaceFrame {
  transform?: string;
  imageOpacity: number;
  openingOpacity: number;
  roundness: number;
}

const approachSeconds = 0.46;
const expandSeconds = 0.44;
const fadeSeconds = 0.18;
const cubic = (amount: number) => amount * amount * (3 - 2 * amount);
const clamp = (amount: number) => Math.max(0, Math.min(1, amount));

/** The same transition can use a monitor, paper, or any other rectangular source. */
export class SurfaceTransition {
  private approached = 0;
  private transferred = 0;
  private frame?: SurfaceFrame;
  private paint?: (frame: SurfaceFrame) => void;
  private fadeOnly: boolean;
  private mounted = false;

  constructor(
    readonly presentation: SurfacePresentation, private readonly origin: CameraPose, reducedMotion: boolean,
  ) {
    this.fadeOnly = reducedMotion;
  }

  connect(paint: (frame: SurfaceFrame) => void) {
    this.paint = paint;
    this.mounted = true;
    if (this.frame) paint(this.frame);
    return () => { this.paint = undefined; this.mounted = false; };
  }

  approach(rail: RailController, aspect: number, seconds: number, reducedMotion: boolean) {
    if (reducedMotion) this.fadeOnly = true;
    const { approachMeters, geometry } = this.presentation;
    if (this.fadeOnly || !approachMeters) return;
    this.approached = Math.min(1, this.approached + seconds / approachSeconds);
    const destination = rail.frameSurface(this.origin, geometry(), aspect, approachMeters);
    rail.applyLocalPose(this.origin, destination, cubic(this.approached));
  }

  /** Called after the source camera's frame has rendered. Returns true at input handoff. */
  transfer(camera: PerspectiveCamera, width: number, height: number, seconds: number) {
    if (!this.mounted || (!this.fadeOnly && this.presentation.approachMeters && this.approached < 1)) return false;
    const quad = this.fadeOnly ? undefined : projectSurface(this.presentation.geometry(), camera, width, height);
    if (!quad) this.fadeOnly = true;
    const duration = this.fadeOnly ? fadeSeconds : expandSeconds;
    const t = clamp(this.transferred / duration);
    let transform: string | undefined;
    if (quad && !this.fadeOnly) {
      const mix = cubic(t);
      const [a, b, c, d] = quad;
      transform = surfaceTransform([
        a.lerp(new Vector2(), mix), b.lerp(new Vector2(width, 0), mix),
        c.lerp(new Vector2(width, height), mix), d.lerp(new Vector2(0, height), mix),
      ], width, height);
      if (!transform) this.fadeOnly = true;
    }
    const openingOpacity = this.fadeOnly ? cubic(t) : cubic(clamp((t - 0.26) / 0.74));
    this.frame = { transform, openingOpacity, imageOpacity: transform ? 1 - openingOpacity : 0, roundness: 1 - cubic(t) };
    this.paint?.(this.frame);
    this.transferred += seconds;
    return t === 1;
  }
}
