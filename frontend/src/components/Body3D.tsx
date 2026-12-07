import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { Side } from "../types/measurement";
import type { ZoneCode } from "../data/bodyZones";

// Cuerpo 3D construido con primitivas: un maniquí oscuro con cada músculo como
// pieza aparte (elipsoides). Cada músculo pertenece a una zona de medida, se pinta
// con el color de su rango y se engrosa o adelgaza según la medida del usuario.
// La persona mira hacia +z; su lado DERECHO queda en x negativo.

type Vec = [number, number, number];

interface Piece {
  zone: ZoneCode;
  side: Side; // lado de la zona ("C" si la zona no tiene lado)
  name: string;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  radii: Vec;
}

interface Core {
  kind: "sphere" | "limb" | "torso";
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: Vec; // sphere: radios; limb: [radio proximal, radio distal, largo]
}

// Perfil del torso (radio, altura) girado en torno al eje Y y aplanado de frente a
// espalda: hombros anchos, cintura estrecha, cadera (forma de V).
const TORSO_PROFILE: [number, number][] = [
  [0.0, 0.86], [0.12, 0.87], [0.155, 0.92], [0.16, 0.97], [0.145, 1.04], [0.14, 1.1],
  [0.152, 1.18], [0.168, 1.26], [0.178, 1.33], [0.172, 1.39], [0.13, 1.45], [0.06, 1.48], [0.0, 1.485],
];
const TORSO = new THREE.LatheGeometry(
  TORSO_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
  40
);

const UP = new THREE.Vector3(0, 1, 0);

function v(x: number, y: number, z: number) {
  return new THREE.Vector3(x, y, z);
}

function quatZ(angle: number) {
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
}

/** Posición y orientación sobre el segmento a→b (t = 0..1), con un desplazamiento. */
function onSegment(a: THREE.Vector3, b: THREE.Vector3, t: number, offset: Vec) {
  const dir = b.clone().sub(a).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  const pos = a.clone().lerp(b, t).add(v(...offset));
  return { pos, quat };
}

function skeleton(sg: number) {
  return {
    shoulder: v(0.2 * sg, 1.38, 0),
    elbow: v(0.25 * sg, 1.11, -0.01),
    wrist: v(0.28 * sg, 0.87, 0.02),
    hip: v(0.095 * sg, 0.93, 0),
    knee: v(0.105 * sg, 0.5, 0.01),
    ankle: v(0.1 * sg, 0.09, -0.01),
  };
}

function buildBody(): { pieces: Piece[]; cores: Core[] } {
  const pieces: Piece[] = [];
  const cores: Core[] = [];
  const I = new THREE.Quaternion();
  const add = (zone: ZoneCode, side: Side, name: string, pos: THREE.Vector3, radii: Vec, quat = I) =>
    pieces.push({ zone, side, name, pos, radii, quat });

  // Núcleo neutro
  cores.push({ kind: "sphere", pos: v(0, 1.635, 0.005), quat: I, scale: [0.092, 0.115, 0.102] });
  cores.push({ kind: "sphere", pos: v(0, 1.57, 0.04), quat: I, scale: [0.06, 0.045, 0.06] }); // mandíbula
  cores.push({ kind: "limb", pos: v(0, 1.505, 0), quat: I, scale: [0.052, 0.047, 0.1] }); // cuello
  cores.push({ kind: "torso", pos: v(0, 0, 0), quat: I, scale: [1, 1, 0.66] });

  for (const sg of [-1, 1]) {
    const side: Side = sg < 0 ? "R" : "L";
    const s = skeleton(sg);
    const seg = (a: THREE.Vector3, b: THREE.Vector3, rA: number, rB: number) => {
      const { pos, quat } = onSegment(a, b, 0.5, [0, 0, 0]);
      cores.push({ kind: "limb", pos, quat, scale: [rA, rB, a.distanceTo(b)] });
    };
    seg(s.shoulder, s.elbow, 0.046, 0.034);
    seg(s.elbow, s.wrist, 0.036, 0.024);
    seg(s.hip, s.knee, 0.085, 0.05);
    seg(s.knee, s.ankle, 0.047, 0.028);
    cores.push({ kind: "sphere", pos: s.shoulder, quat: I, scale: [0.05, 0.05, 0.05] });
    cores.push({ kind: "sphere", pos: s.hip, quat: I, scale: [0.08, 0.08, 0.08] });
    cores.push({ kind: "sphere", pos: s.elbow, quat: I, scale: [0.035, 0.035, 0.035] });
    cores.push({ kind: "sphere", pos: s.wrist, quat: I, scale: [0.025, 0.025, 0.025] });
    cores.push({ kind: "sphere", pos: s.knee.clone().add(v(0, 0, 0.008)), quat: I, scale: [0.05, 0.05, 0.05] });
    const hand = onSegment(s.elbow, s.wrist, 1.28, [0, 0, 0]);
    cores.push({ kind: "sphere", pos: hand.pos, quat: hand.quat, scale: [0.028, 0.07, 0.045] });
    cores.push({ kind: "sphere", pos: v(s.ankle.x, 0.035, 0.05), quat: I, scale: [0.045, 0.035, 0.11] });

    // Cuello / trapecio
    add("neck", "C", "Trapecio", v(0.085 * sg, 1.45, -0.035), [0.085, 0.032, 0.05], quatZ(-0.45 * sg));
    add("neck", "C", "Esternocleidomastoideo", v(0.028 * sg, 1.5, 0.03), [0.016, 0.06, 0.018], quatZ(0.35 * sg));
    // Hombros
    add("shoulders", "C", "Deltoides", s.shoulder.clone().add(v(0.018 * sg, -0.015, 0)), [0.06, 0.085, 0.066], quatZ(0.18 * sg));
    // Pecho y espalda
    add("chest", "C", "Pectoral", v(0.075 * sg, 1.3, 0.088), [0.088, 0.062, 0.035], quatZ(0.12 * sg));
    add("chest", "C", "Dorsal", v(0.11 * sg, 1.22, -0.08), [0.07, 0.15, 0.04], quatZ(-0.3 * sg));
    // Brazo
    let p = onSegment(s.shoulder, s.elbow, 0.55, [0, 0, 0.03]);
    add("arm", side, "Bíceps", p.pos, [0.041, 0.09, 0.042], p.quat);
    p = onSegment(s.shoulder, s.elbow, 0.45, [0.004 * sg, 0, -0.03]);
    add("arm", side, "Tríceps", p.pos, [0.043, 0.1, 0.04], p.quat);
    // Antebrazo
    p = onSegment(s.elbow, s.wrist, 0.3, [0, 0, 0]);
    add("forearm", side, "Antebrazo", p.pos, [0.043, 0.11, 0.04], p.quat);
    // Cintura: six-pack, oblicuos, lumbar
    for (let i = 0; i < 3; i++) {
      add("waist", "C", "Abdomen", v(0.036 * sg, 1.17 - 0.064 * i, 0.088), [0.032, 0.029, 0.018]);
    }
    add("waist", "C", "Oblicuo", v(0.118 * sg, 1.06, 0.03), [0.035, 0.1, 0.065]);
    add("waist", "C", "Lumbar", v(0.042 * sg, 1.04, -0.085), [0.04, 0.09, 0.03]);
    // Cadera / glúteos
    add("hips", "C", "Glúteo", v(0.075 * sg, 0.9, -0.075), [0.085, 0.1, 0.075]);
    add("hips", "C", "Abductor", v(0.15 * sg, 0.93, 0.0), [0.035, 0.06, 0.05]);
    // Muslo
    p = onSegment(s.hip, s.knee, 0.45, [0.006 * sg, 0, 0.035]);
    add("thigh", side, "Cuádriceps", p.pos, [0.07, 0.2, 0.06], p.quat);
    p = onSegment(s.hip, s.knee, 0.8, [-0.026 * sg, 0, 0.032]);
    add("thigh", side, "Vasto interno", p.pos, [0.038, 0.07, 0.04], p.quat);
    p = onSegment(s.hip, s.knee, 0.5, [0, 0, -0.035]);
    add("thigh", side, "Femoral", p.pos, [0.06, 0.19, 0.05], p.quat);
    p = onSegment(s.hip, s.knee, 0.3, [-0.04 * sg, 0, 0]);
    add("thigh", side, "Aductor", p.pos, [0.04, 0.13, 0.045], p.quat);
    // Pantorrilla
    p = onSegment(s.knee, s.ankle, 0.28, [0, 0, -0.03]);
    add("calf", side, "Gemelo", p.pos, [0.05, 0.12, 0.05], p.quat);
    p = onSegment(s.knee, s.ankle, 0.38, [0.01 * sg, 0, 0.026]);
    add("calf", side, "Tibial", p.pos, [0.024, 0.13, 0.024], p.quat);
  }
  // Abdomen bajo y trapecio medio (centro)
  add("waist", "C", "Abdomen", v(0, 0.99, 0.093), [0.06, 0.04, 0.02]);
  add("neck", "C", "Trapecio", v(0, 1.33, -0.1), [0.065, 0.13, 0.03]);
  return { pieces, cores };
}

const SPHERE = new THREE.SphereGeometry(1, 32, 24);
const SKIN = new THREE.MeshStandardMaterial({ color: "#3a4658", roughness: 0.7, metalness: 0.05 });

export interface Body3DProps {
  colorFor: (zone: ZoneCode, side: Side) => string;
  /** Multiplicador de grosor por zona/lado (1 = medida media). */
  thicknessFor?: (zone: ZoneCode, side: Side) => number;
  selected?: { zone: ZoneCode; side: Side } | null;
  /** Etiqueta del músculo seleccionado (p. ej. "Brazo der. · Oro I"). */
  selectedLabel?: string;
  onSelect?: (zone: ZoneCode, side: Side) => void;
  /** Cambia (n) para pedir que la cámara gire hacia la zona seleccionada. */
  focusRequest?: number;
  /** Ángulo (radianes) al que girar cuando llega un focusRequest: 0 frente, π espalda. */
  focusAzimuth?: number;
  apexFor?: (zone: ZoneCode, side: Side) => boolean;
}

export default function Body3D(props: Body3DProps) {
  return (
    <Canvas
      camera={{ position: [0, 0.95, 3.5], fov: 33 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      style={{ touchAction: "none" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ colorFor, thicknessFor, selected, selectedLabel, onSelect, focusRequest, focusAzimuth = 0, apexFor }: Body3DProps) {
  const body = useMemo(buildBody, []);
  const controls = useRef<OrbitControlsImpl>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [interacted, setInteracted] = useState(false);
  const turning = useRef<number | null>(null);

  useEffect(() => {
    if (focusRequest) turning.current = focusAzimuth;
  }, [focusRequest, focusAzimuth]);

  useFrame(() => {
    const c = controls.current;
    if (!c || turning.current == null) return;
    const cur = c.getAzimuthalAngle();
    let diff = turning.current - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) < 0.01) {
      turning.current = null;
      return;
    }
    c.setAzimuthalAngle(cur + diff * 0.12);
    c.update();
  });

  useEffect(() => {
    document.body.style.cursor = hover ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hover]);

  const selectedPieces = selected
    ? body.pieces.filter((p) => p.zone === selected.zone && p.side === selected.side)
    : [];
  const labelPos = selectedPieces.length
    ? selectedPieces
        .reduce((acc, p) => acc.add(p.pos), new THREE.Vector3())
        .divideScalar(selectedPieces.length)
    : null;

  return (
    <>
      <hemisphereLight args={["#dbeafe", "#1e293b", 0.7]} />
      <directionalLight position={[2, 4, 3]} intensity={1.8} />
      <directionalLight position={[-3, 2, -2.5]} intensity={0.9} color="#93c5fd" />
      <directionalLight position={[0, 1, -3]} intensity={0.5} />

      <group>
        {body.cores.map((c, i) =>
          c.kind === "sphere" ? (
            <mesh key={`c${i}`} geometry={SPHERE} position={c.pos} quaternion={c.quat} scale={c.scale} material={SKIN} />
          ) : c.kind === "torso" ? (
            <mesh key={`c${i}`} geometry={TORSO} position={c.pos} scale={c.scale} material={SKIN} />
          ) : (
            <mesh key={`c${i}`} position={c.pos} quaternion={c.quat} material={SKIN}>
              {/* el cilindro apunta su "tope" (+y) hacia el extremo distal */}
              <cylinderGeometry args={[c.scale[1], c.scale[0], c.scale[2], 20, 1, false]} />
            </mesh>
          )
        )}

        {body.pieces.map((p, i) => {
          const key = `${p.zone}_${p.side}`;
          const isSel = !!selected && selected.zone === p.zone && selected.side === p.side;
          const isHover = hover === key;
          const k = thicknessFor ? thicknessFor(p.zone, p.side) : 1;
          const grow = isSel ? 1.06 : 1;
          const color = colorFor(p.zone, p.side);
          const apex = apexFor?.(p.zone, p.side) ?? false;
          return (
            <mesh
              key={i}
              geometry={SPHERE}
              position={p.pos}
              quaternion={p.quat}
              scale={[p.radii[0] * k * grow, p.radii[1] * grow, p.radii[2] * k * grow]}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                if (e.delta > 6) return; // fue un arrastre para girar
                e.stopPropagation();
                onSelect?.(p.zone, p.side);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover(key);
              }}
              onPointerOut={() => setHover((h) => (h === key ? null : h))}
            >
              <meshStandardMaterial
                color={color}
                roughness={apex ? 0.25 : 0.45}
                metalness={apex ? 0.55 : 0.08}
                emissive={color}
                emissiveIntensity={isSel ? 0.45 : isHover ? 0.2 : 0.04}
              />
            </mesh>
          );
        })}

        {labelPos && selectedLabel && (
          <Html position={labelPos} center distanceFactor={2.4} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg -translate-y-8">
              {selectedLabel}
            </div>
          </Html>
        )}
      </group>

      <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={2} blur={2.2} far={1} color="#020617" />

      <OrbitControls
        ref={controls}
        target={[0, 0.88, 0]}
        enablePan={false}
        minDistance={1.1}
        maxDistance={4.2}
        minPolarAngle={0.35}
        maxPolarAngle={1.75}
        autoRotate={!interacted && !selected}
        autoRotateSpeed={0.9}
        onStart={() => {
          setInteracted(true);
          turning.current = null;
        }}
      />
    </>
  );
}
