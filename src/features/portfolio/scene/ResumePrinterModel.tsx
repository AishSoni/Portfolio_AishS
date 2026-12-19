import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Mesh } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import inSitePalette from "../../../palettes/in-site.json";

export const printDurationMs = 3600;
const stageWidth = 5;
const stageHeight = 7.55;
const slotY = 2.92;
const paperWidth = 3.16;
const paperHeight = 4.35;

function makePaperTexture() {
  const sheet = document.createElement("canvas");
  sheet.width = 480;
  sheet.height = 660;
  const ink = sheet.getContext("2d");
  if (!ink) return null;

  // An illustrative sheet; the actual document is opened from the panel actions.
  ink.fillStyle = inSitePalette["printer-sheet"];
  ink.fillRect(0, 0, sheet.width, sheet.height);
  ink.fillStyle = inSitePalette["printer-sheet-ink"];
  ink.font = "600 34px system-ui";
  ink.fillText("Aish Soni", 44, 81);
  ink.font = "600 13px system-ui";
  ink.fillText("RÉSUMÉ", 46, 111);
  ink.fillStyle = inSitePalette["resume-accent"];
  ink.fillRect(45, 137, 56, 3);
  ink.fillStyle = inSitePalette["printer-sheet-rule"];
  ink.fillRect(45, 157, 390, 2);

  for (const top of [196, 315, 434, 553]) {
    ink.fillStyle = inSitePalette["printer-sheet-heading"];
    ink.fillRect(45, top, 83, 6);
    ink.fillStyle = inSitePalette["printer-sheet-detail"];
    ink.fillRect(45, top + 23, 164, 4);
    ink.fillRect(45, top + 39, 136, 4);
    ink.fillRect(250, top + 23, 185, 4);
    ink.fillRect(250, top + 39, 154, 4);
  }

  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function PrinterProp({ started, reducedMotion }: { started: number | null; reducedMotion: boolean }) {
  const paper = useRef<Mesh>(null);
  const body = useMemo(() => new RoundedBoxGeometry(4.54, 0.65, 0.75, 3, 0.16), []);
  const texture = useMemo(makePaperTexture, []);
  const scale = useThree(({ viewport }) => Math.min(viewport.width / stageWidth, viewport.height / stageHeight));
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => () => { body.dispose(); texture?.dispose(); }, [body, texture]);
  useEffect(() => { invalidate(); }, [started, reducedMotion, invalidate]);
  useFrame(() => {
    const page = paper.current;
    if (!page || started === null) return;
    const elapsed = performance.now() - started;
    const progress = reducedMotion ? 1 : Math.min(elapsed / printDurationMs, 1);
    const feed = Math.min(progress / 0.72, 1);
    const release = Math.max(0, (progress - 0.72) / 0.28);
    const settle = release * release * (3 - 2 * release);
    page.visible = true;
    page.scale.y = feed;
    page.position.set(0.2 * settle, slotY - (paperHeight / 2) * feed - 1.93 * settle, 0.025 + 0.5 * settle);
    page.rotation.set(0.11 * settle, 0, -0.1 * settle);
    // Keep the sheet artwork at its natural scale as it emerges from the slot.
    if (texture) texture.repeat.y = feed;
    if (progress < 1) invalidate();
  });

  return (
    <group scale={scale}>
      <group position={[0, 3.22, 0]} rotation={[-0.08, 0, 0.008]}>
        <mesh geometry={body}>
          <meshStandardMaterial color={inSitePalette["printer-metal"]} roughness={0.27} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.02, 0.375]}>
          <boxGeometry args={[4.22, 0.32, 0.015]} />
          <meshStandardMaterial color={inSitePalette["printer-face"]} roughness={0.24} metalness={0.16} />
        </mesh>
        <mesh position={[0, -0.252, 0.358]}>
          <boxGeometry args={[3.91, 0.088, 0.095]} />
          <meshStandardMaterial color={inSitePalette["printer-slot"]} />
        </mesh>
        <mesh position={[0, -0.286, 0.407]}>
          <boxGeometry args={[3.7, 0.015, 0.008]} />
          <meshBasicMaterial color={inSitePalette["printer-seam"]} />
        </mesh>
        <mesh position={[1.91, 0.07, 0.392]}>
          <sphereGeometry args={[0.041, 12, 8]} />
          <meshBasicMaterial color={inSitePalette[started === null ? "printer-light-idle" : "printer-light-active"]} />
        </mesh>
      </group>
      <mesh ref={paper} visible={false}>
        <planeGeometry args={[paperWidth, paperHeight]} />
        <meshBasicMaterial color={inSitePalette["printer-sheet"]} map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function ResumePrinterModel(props: { started: number | null; reducedMotion: boolean }) {
  return (
    <Canvas aria-hidden="true" frameloop="demand" dpr={[1, 1.5]} orthographic camera={{ position: [0, 0, 450] }}>
      <ambientLight color={inSitePalette.white} intensity={1.2} />
      <directionalLight color={inSitePalette.white} position={[-3, 5, 4]} intensity={2.15} />
      <directionalLight color={inSitePalette.white} position={[3, -2, 4]} intensity={0.55} />
      <PrinterProp {...props} />
    </Canvas>
  );
}
