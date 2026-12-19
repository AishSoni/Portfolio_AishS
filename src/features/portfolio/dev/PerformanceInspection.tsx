"use client";

import { useThree } from "@react-three/fiber";
import { PerfHeadless } from "r3f-perf";
import { useLayoutEffect, useRef } from "react";
import { Scene } from "three";
import { useStore } from "zustand";
import type { CourtyardStore } from "../courtyard-store";
import { perfLogsPerSecond } from "./performance-constants";

const hookNames = ["onBeforeRender", "onAfterRender"] as const;
const sceneDefaults = hookNames.map((name) => Object.getOwnPropertyDescriptor(Scene.prototype, name));

function ContextInspection({ store, version }: { store: CourtyardStore; version: number }) {
  const scene = useThree((state) => state.scene);
  const hooks = useRef<Array<Scene[typeof hookNames[number]]>>(null);
  useLayoutEffect(() => {
    // r3f-perf installs prototype hooks. Limit them to this scene and GPU context.
    hooks.current ??= hookNames.map((name) => scene[name]);
    const previous = hookNames.map((name) => Object.getOwnPropertyDescriptor(scene, name));
    hookNames.forEach((name, i) => {
      const descriptor = sceneDefaults[i];
      if (descriptor) Object.defineProperty(Scene.prototype, name, descriptor);
      else Reflect.deleteProperty(Scene.prototype, name);
      const hook = hooks.current![i];
      Object.defineProperty(scene, name, {
        configurable: true,
        value: (...args: Parameters<typeof hook>) => {
          const { status, contextVersion } = store.getState();
          if (status === "ready" && contextVersion === version) hook.call(scene, ...args);
        },
      });
    });
    return () => hookNames.forEach((name, i) => {
      const descriptor = previous[i];
      if (descriptor) Object.defineProperty(scene, name, descriptor);
      else Reflect.deleteProperty(scene, name);
    });
  }, [scene, store, version]);
  return <PerfHeadless logsPerSecond={perfLogsPerSecond} overClock={false} />;
}

export default function PerformanceInspection({ store }: { store: CourtyardStore }) {
  const status = useStore(store, (state) => state.status);
  const version = useStore(store, (state) => state.contextVersion);
  return status === "ready" ? <ContextInspection key={version} store={store} version={version} /> : null;
}
