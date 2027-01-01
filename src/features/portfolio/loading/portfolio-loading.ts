import { Box3, type WebGLRenderer } from "three";
import { portraitNames } from "../media/media-groups";
import type { EntryStop } from "../navigation/section-entry";
import { loadPortfolio, loadLightingExport } from "../scene/load-scene";
import type { bindBakedLighting } from "../scene/baked-lighting";
import { measureSakuraCanopy } from "../sections/philosophy/sakura-canopy";
import { bindProjectConsole } from "../sections/selected-work/project-console";
import { bindProjectDisplays, loadProjectDisplayFont } from "../sections/selected-work/project-displays";
import type { SelectedWorkCopy } from "../sections/selected-work/content";
import { planMainGroups, type MainGroup } from "./asset-groups";
import { fetchAsset, loadJson } from "./asset-requests";
import { LoadCoordinator } from "./load-coordinator";
import { loadPortraits } from "./portraits";
import { defaultLoadingStrategy, type LoadingStrategy } from "./loading-presets";

export class PortfolioLoading extends LoadCoordinator {
  readonly groups;
  portraits?: Awaited<ReturnType<typeof loadPortraits>>;
  lighting?: ReturnType<typeof bindBakedLighting>;
  philosophy?: { statement: { title: string; html: string }; canopy: ReturnType<typeof measureSakuraCanopy> };
  selectedWork?: {
    copy: SelectedWorkCopy;
    console: ReturnType<typeof bindProjectConsole>;
    displays: ReturnType<typeof bindProjectDisplays>;
    bounds: Box3;
  };
  private portraitUploads = 0;
  private lightmapUploads = 0;
  get requiresSwipeReady() { return this.destination === "kiosk"; }

  constructor(readonly destination: EntryStop, readonly initialBaked: boolean,
    readonly strategy: LoadingStrategy = defaultLoadingStrategy, private readonly fixtures = false,
    readonly directEntry = destination !== "kiosk",
  ) {
    super();
    this.groups = planMainGroups(destination, strategy, initialBaked);
  }

  private world() {
    return this.run("world", () => loadPortfolio(this));
  }

  requestLighting() {
    return this.run("baked-lighting", async () => {
      const { loadBakedMaps, bindBakedLighting } = await import("../scene/baked-lighting");
      const [world, maps] = await Promise.all([
        this.world(),
        loadLightingExport(this, "baked-lighting").then((lighting) => loadBakedMaps(this, lighting.bakedLighting)),
      ]);
      return this.lighting = bindBakedLighting(world.foreground, maps, world.worldFx);
    });
  }

  requestPortraits() {
    return this.run("kiosk-portraits", async () => {
      this.portraitUploads = 0;
      return this.portraits = await loadPortraits(this, this.fixtures);
    });
  }

  requestPhilosophy() {
    const group = "philosophy";
    return this.run(group, async () => {
      const fontUrl = "/fonts/fraunces-light-italic.woff2";
      const [statement, canopy] = await Promise.all([
        loadJson<{ title: string; html: string }>(this, group, "/api/philosophy"),
        this.world().then((world) => measureSakuraCanopy(world.sakuraBlossoms)),
        this.asset(group, fontUrl, async () => {
          const buffer = await (await fetchAsset(fontUrl)).arrayBuffer();
          await this.decode(group, fontUrl, async () => {
            const face = await new FontFace("Philosophy Fraunces", buffer, { style: "italic", weight: "100" }).load();
            document.fonts.add(face);
          });
        }),
      ]);
      return this.philosophy = { statement, canopy };
    });
  }

  requestSelectedWork() {
    const group = "selected-work";
    return this.run(group, async () => {
      const [copy, world] = await Promise.all([
        loadJson<SelectedWorkCopy>(this, group, "/api/selected-work"),
        this.world(),
        loadProjectDisplayFont(),
      ]);
      await world.drawSelectedWorkSign?.(copy.title);
      const controls = bindProjectConsole(world);
      const displays = bindProjectDisplays(world);
      const bounds = new Box3();
      for (const target of controls.targets.keys()) bounds.expandByObject(target, true);
      for (const display of Object.values(displays)) {
        for (const corner of display.geometry()) bounds.expandByPoint(corner);
      }
      return this.selectedWork = { copy, console: controls, displays, bounds };
    });
  }

  private request(group: MainGroup) {
    if (group === "baked-lighting") return this.requestLighting();
    if (group === "kiosk-portraits") return this.requestPortraits();
    if (group === "philosophy") return this.requestPhilosophy();
    if (group === "selected-work") return this.requestSelectedWork();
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
    if (!this.lightmapUploads) this.record?.({ type: "renderer-start", group: "baked-lighting" });
    // No more than two EXR uploads in a frame. Binding the batch is atomic.
    const end = Math.min(this.lightmapUploads + 2, textures.length);
    while (this.lightmapUploads < end) {
      gl.initTexture(textures[this.lightmapUploads]);
      this.lightmapUploads++;
    }
    if (this.lightmapUploads !== textures.length) return false;
    this.record?.({ type: "renderer-end", group: "baked-lighting" });
    return true;
  }

  preparePortraits(gl: WebGLRenderer) {
    if (!this.portraits || this.status("kiosk-portraits") !== "prepared") return false;
    if (this.portraitUploads === portraitNames.length) return true;
    const asset = portraitNames[this.portraitUploads];
    this.record?.({ type: "renderer-start", group: "kiosk-portraits", asset });
    gl.initTexture(this.portraits[asset]);
    const context = gl.getContext();
    const error = context.getError();
    if (error !== context.NO_ERROR) throw new Error(`Kiosk portrait upload failed (GL 0x${error.toString(16)}).`);
    this.record?.({ type: "renderer-end", group: "kiosk-portraits", asset });
    this.portraitUploads++;
    return this.portraitUploads === portraitNames.length;
  }
}
