import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Mesh } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import "./resume-printer-prop.css";

//TEMPORARY FILE FOR MODEL, DO NOT TAKE INTO PRODUCTION WITHOUT PROPER PRINTER 3D MODEL

export const printDurationMs = 3600;
const stageWidth = 5;
const stageHeight = 7.55;
const slotY = 2.92;
const paperWidth = 3.16;
const paperHeight = 4.35;

function makePaperTexture(source?: HTMLCanvasElement | null) {
  let sheet = source;
  if (!sheet) {
    sheet = document.createElement("canvas");
    sheet.width = 480;
    sheet.height = 660;
    const ink = sheet.getContext("2d");
    if (!ink) return null;

    // Neutral stand-in while the published document is unavailable.
    ink.fillStyle = "#fffefb";
    ink.fillRect(0, 0, sheet.width, sheet.height);
    ink.fillStyle = "#d0d1cb";
    for (let top = 180; top < 600; top += 96) {
      ink.fillRect(45, top, 120, 6);
      ink.fillRect(45, top + 22, 390, 4);
      ink.fillRect(45, top + 38, 310, 4);
    }
  }

  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function PrinterProp({ started, reducedMotion, paperCanvas }: {
  started: number | null;
  reducedMotion: boolean;
  paperCanvas?: HTMLCanvasElement | null;
}) {
  const paper = useRef<Mesh>(null);
  const body = useMemo(() => new RoundedBoxGeometry(4.54, 0.65, 0.75, 3, 0.16), []);
  const texture = useMemo(() => makePaperTexture(paperCanvas), [paperCanvas]);
  const scale = useThree(({ viewport }) => Math.min(viewport.width / stageWidth, viewport.height / stageHeight));
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => () => { body.dispose(); texture?.dispose(); }, [body, texture]);
  useEffect(() => { invalidate(); }, [paperCanvas, started, reducedMotion, invalidate]);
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
          <meshStandardMaterial color="#afb2b2" roughness={0.27} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.02, 0.375]}>
          <boxGeometry args={[4.22, 0.32, 0.015]} />
          <meshStandardMaterial color="#d9dbda" roughness={0.24} metalness={0.16} />
        </mesh>
        <mesh position={[0, -0.252, 0.358]}>
          <boxGeometry args={[3.91, 0.088, 0.095]} />
          <meshStandardMaterial color="#353633" />
        </mesh>
        <mesh position={[0, -0.286, 0.407]}>
          <boxGeometry args={[3.7, 0.015, 0.008]} />
          <meshBasicMaterial color="#8a2220" />
        </mesh>
        <mesh position={[1.91, 0.07, 0.392]}>
          <sphereGeometry args={[0.041, 12, 8]} />
          <meshBasicMaterial color={started === null ? "#db2f24" : "#f1432e"} />
        </mesh>
      </group>
      <mesh ref={paper} visible={false}>
        <planeGeometry args={[paperWidth, paperHeight]} />
        <meshBasicMaterial color="#fffefb" map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function ResumePrinterModel(props: {
  started: number | null;
  reducedMotion: boolean;
  paperCanvas?: HTMLCanvasElement | null;
}) {
  return (
    <Canvas aria-hidden="true" frameloop="demand" dpr={[1, 1.5]} orthographic camera={{ position: [0, 0, 450] }}>
      <ambientLight color="#ffffff" intensity={1.2} />
      <directionalLight color="#ffffff" position={[-3, 5, 4]} intensity={2.15} />
      <directionalLight color="#ffffff" position={[3, -2, 4]} intensity={0.55} />
      <PrinterProp {...props} />
    </Canvas>
  );
}
