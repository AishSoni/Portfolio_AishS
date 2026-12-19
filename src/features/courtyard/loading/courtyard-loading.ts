import type { WebGLRenderer } from "three";
import { portraitNames } from "../media/media-groups";
import type { EntryStop } from "../navigation/section-entry";
import { loadCourtyard, loadLightingExport } from "../scene/load-scene";
import type { bindBakedLighting } from "../scene/baked-lighting";
import { planMainGroups, type MainGroup } from "./asset-groups";
import { LoadCoordinator } from "./load-coordinator";
import { loadPortraits } from "./portraits";
import { defaultLoadingStrategy, type LoadingStrategy } from "./loading-presets";

export class CourtyardLoading extends LoadCoordinator {
  readonly groups;
  portraits?: Awaited<ReturnType<typeof loadPortraits>>;
  lighting?: ReturnType<typeof bindBakedLighting>;
  private portraitUploads = 0;
  private lightmapUploads = 0;
  // Spec 04 changes this when the real kiosk transition replaces the temporary pose.
  readonly requiresSwipeReady = false;

  constructor(readonly destination: EntryStop, readonly initialBaked: boolean,
    readonly strategy: LoadingStrategy = defaultLoadingStrategy, private readonly fixtures = false,
    readonly directEntry = destination !== "kiosk",
  ) {
    super();
    this.groups = planMainGroups(destination, strategy, initialBaked);
  }

  private world() {
    return this.run("world", () => loadCourtyard(this));
  }

  requestLighting() {
    return this.run("baked-lighting", async () => {
      const { loadBakedMaps, bindBakedLighting } = await import("../scene/baked-lighting");
      const [world, maps] = await Promise.all([
        this.world(),
        loadLightingExport(this, "baked-lighting").then((lighting) => loadBakedMaps(this, lighting.bakedLighting)),
      ]);
      return this.lighting = bindBakedLighting(world.foreground, maps, world.aoStrength);
    });
  }

  requestPortraits() {
    return this.run("kiosk-portraits", async () => this.portraits = await loadPortraits(this, this.fixtures));
  }

  private request(group: MainGroup) {
    if (group === "baked-lighting") return this.requestLighting();
    if (group === "kiosk-portraits") return this.requestPortraits();
    return this.world();
  }

  async loadEntry() {
    await Promise.all(this.groups.entry.map((group) => this.request(group)));
    return this.world();
  }

  loadBackground() {
    for (const group of this.groups.background) {
      if (this.status(group) === "pending") void this.request(group).catch(console.error);
    }
  }

  retryBackground() {
    for (const group of this.groups.background) {
      if (this.status(group) === "failed") void this.request(group).catch(console.error);
    }
  }

  override invalidateRenderer() {
    super.invalidateRenderer();
    this.portraitUploads = 0;
    this.lightmapUploads = 0;
  }

  prepareLighting(gl: WebGLRenderer) {
    const textures = this.lighting?.textures;
    if (!textures) return false;
    if (this.lightmapUploads === textures.length) return true;
    if (!this.lightmapUploads) this.record({ type: "renderer-start", group: "baked-lighting" });
    // No more than two EXR uploads in a frame. Binding the batch is atomic.
    const end = Math.min(this.lightmapUploads + 2, textures.length);
    while (this.lightmapUploads < end) {
      gl.initTexture(textures[this.lightmapUploads]);
      this.lightmapUploads++;
    }
    if (this.lightmapUploads !== textures.length) return false;
    this.record({ type: "renderer-end", group: "baked-lighting" });
    return true;
  }

  preparePortraits(gl: WebGLRenderer) {
    if (!this.portraits || this.status("kiosk-portraits") !== "prepared") return;
    const asset = portraitNames[this.portraitUploads];
    this.record({ type: "renderer-start", group: "kiosk-portraits", asset });
    try {
      gl.initTexture(this.portraits[asset]);
    } catch (error) {
      this.portraitUploads = 0;
      this.failed("kiosk-portraits");
      throw error;
    }
    this.record({ type: "renderer-end", group: "kiosk-portraits", asset });
    this.portraitUploads++;
    if (this.portraitUploads === portraitNames.length) this.ready("kiosk-portraits");
  }
}
