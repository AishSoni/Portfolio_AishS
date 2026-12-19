import { mainGroups, type MainGroup } from "./asset-groups";

export type GroupStatus = "pending" | "loading" | "prepared" | "ready" | "failed";

export type LoadEvent =
  | { type: "requested" | "retry" | "prepared" | "ready" | "failed"; group: MainGroup }
  | { type: "request" | "decode-start" | "decode-end"; group: MainGroup; url: string }
  | { type: "renderer-start" | "renderer-end"; group: MainGroup; asset?: string }
  | { type: "hold-start" | "hold-end"; group: MainGroup; position: number }
  | { type: "first-view" | "controls-enabled" | "revealed" | "swipe-ready" | "loader-cleared" };

export class LoadCoordinator {
  private readonly jobs = new Map<MainGroup, Promise<unknown>>();
  private readonly requests = new Map<string, { work: Promise<unknown>; groups: Set<MainGroup> }>();
  private readonly listeners = new Set<() => void>();
  private readonly states = new Map<MainGroup, GroupStatus>();
  private version = 0;
  onEvent?: (event: LoadEvent) => void;

  status(group: MainGroup) {
    return this.states.get(group) ?? "pending";
  }

  getVersion = () => this.version;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private update(group: MainGroup, status: GroupStatus) {
    this.states.set(group, status);
    this.version++;
    for (const listener of this.listeners) listener();
  }

  record(event: LoadEvent) {
    this.onEvent?.(event);
  }

  run<T>(group: MainGroup, load: () => Promise<T>): Promise<T> {
    const existing = this.jobs.get(group);
    if (existing) return existing as Promise<T>;
    const retry = this.status(group) === "failed";
    const work = Promise.resolve().then(load).then((value) => {
      this.update(group, "prepared");
      this.record({ type: "prepared", group });
      return value;
    }).catch((error: unknown) => {
      this.failed(group);
      throw error;
    });
    this.jobs.set(group, work);
    this.update(group, "loading");
    if (retry) this.record({ type: "retry", group });
    this.record({ type: "requested", group });
    return work;
  }

  failed(group: MainGroup) {
    this.jobs.delete(group);
    this.update(group, "failed");
    this.record({ type: "failed", group });
  }

  ready(group: MainGroup) {
    if (this.status(group) !== "prepared") return;
    this.update(group, "ready");
    this.record({ type: "ready", group });
  }

  invalidateRenderer() {
    for (const group of mainGroups) {
      if (this.status(group) === "ready") this.update(group, "prepared");
    }
  }

  asset<T>(group: MainGroup, url: string, load: () => Promise<T>): Promise<T> {
    const existing = this.requests.get(url);
    if (existing) {
      if (!existing.groups.has(group)) {
        existing.groups.add(group);
        this.record({ type: "request", group, url });
      }
      return existing.work as Promise<T>;
    }
    this.record({ type: "request", group, url });
    const work = Promise.resolve().then(load).catch((error: unknown) => {
      this.requests.delete(url);
      throw error;
    });
    this.requests.set(url, { work, groups: new Set([group]) });
    return work;
  }

  discardAsset(url: string) {
    this.requests.delete(url);
  }

  async decode<T>(group: MainGroup, url: string, parse: () => T | Promise<T>) {
    this.record({ type: "decode-start", group, url });
    const value = await parse();
    this.record({ type: "decode-end", group, url });
    return value;
  }
}
