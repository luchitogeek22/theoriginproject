"use client";

import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { MISSIONS, formatWavelength, type MissionKey } from "@/lib/missions";

export type SceneMode = "inspect" | "mirrors" | "orbits";

const COLORS: Record<MissionKey, string> = {
  SPHEREX: "#6f9be8",
  HST: "#c8a45c",
  JWST: "#42D9F5",
  ROMAN: "#9675FF",
};

function hexShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/** Procedural 3D model of SPHEREx (conical photon shields + wide-field telescope + solar bus). */
function SpherexModel({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.25;
  });
  return (
    <group ref={ref} scale={scale}>
      {/* Three nested conical photon shields */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[1.15, 0.55, 1.35, 32, 1, true]} />
        <meshStandardMaterial color="#162952" emissive="#2456b8" emissiveIntensity={0.25} side={THREE.DoubleSide} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.92, 0.45, 1.25, 32, 1, true]} />
        <meshStandardMaterial color="#1f3b73" side={THREE.DoubleSide} metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.68, 0.36, 1.12, 32, 1, true]} />
        <meshStandardMaterial color="#2a4f96" side={THREE.DoubleSide} metalness={0.75} roughness={0.25} />
      </mesh>
      {/* Telescope barrel */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.95, 24]} />
        <meshStandardMaterial color="#e8eefc" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.76, 0]}>
        <circleGeometry args={[0.22, 24]} />
        <meshStandardMaterial color="#42D9F5" emissive="#42D9F5" emissiveIntensity={0.6} side={THREE.DoubleSide} />
      </mesh>
      {/* Spacecraft bus + solar panels */}
      <mesh position={[0, -0.62, 0]}>
        <boxGeometry args={[0.85, 0.32, 0.85]} />
        <meshStandardMaterial color="#1c2946" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0.95, -0.62, 0]}>
        <boxGeometry args={[0.9, 0.04, 0.42]} />
        <meshStandardMaterial color="#2456b8" emissive="#1c3f8a" emissiveIntensity={0.4} metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[-0.95, -0.62, 0]}>
        <boxGeometry args={[0.9, 0.04, 0.42]} />
        <meshStandardMaterial color="#2456b8" emissive="#1c3f8a" emissiveIntensity={0.4} metalness={0.6} roughness={0.25} />
      </mesh>
    </group>
  );
}

/** Procedural 3D model of Hubble (cylindrical OTA tube + aperture door + twin solar wings). */
function HubbleModel({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.22;
  });
  return (
    <group ref={ref} scale={scale} rotation={[0.25, 0, 0.15]}>
      {/* Main optical tube */}
      <mesh>
        <cylinderGeometry args={[0.42, 0.42, 2.0, 32]} />
        <meshStandardMaterial color="#c8d2e6" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Aft shroud */}
      <mesh position={[0, -0.82, 0]}>
        <cylinderGeometry args={[0.52, 0.52, 0.72, 32]} />
        <meshStandardMaterial color="#1c2946" metalness={0.55} roughness={0.4} />
      </mesh>
      {/* Accent gold trim */}
      <mesh position={[0, 0.96, 0]}>
        <torusGeometry args={[0.42, 0.04, 16, 32]} />
        <meshStandardMaterial color="#c8a45c" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Aperture door */}
      <mesh position={[-0.36, 1.24, 0]} rotation={[0, 0, 0.55]}>
        <boxGeometry args={[0.85, 0.05, 0.85]} />
        <meshStandardMaterial color="#c8a45c" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Solar wings */}
      <mesh position={[1.45, 0.05, 0]}>
        <boxGeometry args={[1.7, 0.04, 0.62]} />
        <meshStandardMaterial color="#1e3a6e" emissive="#2456b8" emissiveIntensity={0.35} metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[-1.45, 0.05, 0]}>
        <boxGeometry args={[1.7, 0.04, 0.62]} />
        <meshStandardMaterial color="#1e3a6e" emissive="#2456b8" emissiveIntensity={0.35} metalness={0.7} roughness={0.25} />
      </mesh>
      {/* Support booms */}
      <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 1.3, 12]} />
        <meshStandardMaterial color="#e8eefc" metalness={0.8} roughness={0.2} />
      </mesh>
    </group>
  );
}

/** Procedural 3D model of JWST (18-segment gold hexagonal mirror + 5-layer diamond sunshield). */
function WebbModel({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  const segGeo = useMemo(() => new THREE.ExtrudeGeometry(hexShape(0.24), { depth: 0.06, bevelEnabled: false }), []);
  const hexPositions = useMemo(() => {
    const pts: [number, number][] = [];
    const r = 0.245;
    const dx = r * Math.sqrt(3);
    const dy = r * 1.5;
    for (let row = -2; row <= 2; row++) {
      const count = 5 - Math.abs(row);
      for (let i = 0; i < count; i++) {
        if (row === 0 && i === 2) continue; // central hole for secondary mirror
        const x = (i - (count - 1) / 2) * dx;
        const y = row * dy;
        pts.push([x, y]);
      }
    }
    return pts;
  }, []);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.2;
  });

  return (
    <group ref={ref} scale={scale}>
      {/* Gold hexagonal primary mirror */}
      <group position={[0, 0.48, 0.05]}>
        {hexPositions.map(([x, y], idx) => (
          <mesh key={idx} geometry={segGeo} position={[x, y, 0]}>
            <meshStandardMaterial color="#d4af5f" emissive="#8f6b24" emissiveIntensity={0.2} metalness={0.95} roughness={0.14} />
          </mesh>
        ))}
        {/* Secondary mirror & tripod struts */}
        <mesh position={[0, 0, 1.05]}>
          <cylinderGeometry args={[0.14, 0.14, 0.06, 20]} />
          <meshStandardMaterial color="#e8eefc" metalness={0.9} roughness={0.2} />
        </mesh>
        <Line points={[[0, 0.9, 0.05], [0, 0, 1.05]]} color="#93a1c0" lineWidth={1.5} />
        <Line points={[[-0.78, -0.45, 0.05], [0, 0, 1.05]]} color="#93a1c0" lineWidth={1.5} />
        <Line points={[[0.78, -0.45, 0.05], [0, 0, 1.05]]} color="#93a1c0" lineWidth={1.5} />
      </group>
      {/* 5-layer diamond sunshield */}
      {[0, 1, 2, 3, 4].map((layer) => (
        <mesh key={layer} position={[0, -0.48 - layer * 0.08, 0]} rotation={[Math.PI / 2, 0, Math.PI / 4]}>
          <planeGeometry args={[2.1 - layer * 0.05, 1.45 - layer * 0.04]} />
          <meshStandardMaterial
            color={layer === 0 ? "#b8c4dc" : "#4a5d85"}
            emissive={layer === 0 ? "#42D9F5" : "#000000"}
            emissiveIntensity={layer === 0 ? 0.1 : 0}
            side={THREE.DoubleSide}
            metalness={0.85}
            roughness={0.28}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Procedural 3D model of Roman (compact wide-field barrel + WFI detector bay + solar shield). */
function RomanModel({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.24;
  });
  return (
    <group ref={ref} scale={scale} rotation={[0.18, 0, -0.1]}>
      {/* Wide-field barrel */}
      <mesh>
        <cylinderGeometry args={[0.58, 0.58, 1.55, 32]} />
        <meshStandardMaterial color="#1f2c4d" metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <torusGeometry args={[0.58, 0.05, 16, 32]} />
        <meshStandardMaterial color="#9675FF" emissive="#9675FF" emissiveIntensity={0.45} metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Side sunshield */}
      <mesh position={[-0.95, 0, 0]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[0.06, 2.05, 1.35]} />
        <meshStandardMaterial color="#2a2252" emissive="#9675FF" emissiveIntensity={0.2} metalness={0.7} roughness={0.3} />
      </mesh>
      {/* WFI sensor glow window */}
      <mesh position={[0.45, -0.15, 0.35]} rotation={[0, 0.65, 0]}>
        <boxGeometry args={[0.42, 0.42, 0.08]} />
        <meshStandardMaterial color="#42D9F5" emissive="#9675FF" emissiveIntensity={0.65} metalness={0.5} roughness={0.2} />
      </mesh>
      {/* Bus */}
      <mesh position={[0, -0.95, 0]}>
        <cylinderGeometry args={[0.64, 0.64, 0.36, 16]} />
        <meshStandardMaterial color="#c8d2e6" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Mode 1: Inspect the active telescope in 3D. */
function InspectScene({ selected }: { selected: MissionKey }) {
  return (
    <group>
      {selected === "SPHEREX" && <SpherexModel scale={1.15} />}
      {selected === "HST" && <HubbleModel scale={1.05} />}
      {selected === "JWST" && <WebbModel scale={1.1} />}
      {selected === "ROMAN" && <RomanModel scale={1.05} />}
    </group>
  );
}

/** Mode 2: True-scale 3D primary mirrors + conceptual FOV light cones. */
function MirrorsAndFovScene({
  selected,
  onSelect,
  labels,
}: {
  selected: MissionKey;
  onSelect: (key: MissionKey) => void;
  labels: Record<MissionKey, string>;
}) {
  const maxD = 6.5;
  const positions: Record<MissionKey, number> = {
    SPHEREX: -4.2,
    HST: -1.8,
    JWST: 1.5,
    ROMAN: 4.4,
  };
  const coneRadius: Record<MissionKey, number> = {
    SPHEREX: 1.45, // huge 40 deg² sky survey cone
    HST: 0.24,     // sharp narrow pencil beam
    JWST: 0.28,    // deep narrow IR beam
    ROMAN: 0.72,   // wide 0.28 deg² survey beam
  };

  return (
    <group position={[0, -0.2, 0]}>
      {MISSIONS.map((m) => {
        const radius = Math.max(0.14, (m.apertureM / maxD) * 1.65);
        const x = positions[m.key];
        const color = COLORS[m.key];
        const active = selected === m.key;
        const beamTop = coneRadius[m.key];
        return (
          <group key={m.key} position={[x, 0, 0]} onClick={() => onSelect(m.key)}>
            {/* Primary mirror disc */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[radius, radius, 0.14, m.key === "JWST" ? 6 : 36]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={active ? 0.55 : 0.18}
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
            {/* Ring highlight when selected */}
            {active && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                <ringGeometry args={[radius + 0.1, radius + 0.18, 36]} />
                <meshBasicMaterial color="#e8eefc" side={THREE.DoubleSide} />
              </mesh>
            )}
            {/* Projected field-of-view light cone */}
            <mesh position={[0, 1.45, 0]}>
              <cylinderGeometry args={[beamTop, Math.max(0.08, radius * 0.45), 2.7, 28, 1, true]} />
              <meshBasicMaterial color={color} transparent opacity={active ? 0.24 : 0.1} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <Html position={[0, -0.55, 0]} center distanceFactor={9}>
              <button
                type="button"
                onClick={() => onSelect(m.key)}
                className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                  active ? "border-starlight bg-deep text-starlight" : "border-line bg-abyss/80 text-mutedstar"
                }`}
              >
                {labels[m.key]} · {m.apertureM} m · {m.fovSqDeg} deg²
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

/** Mode 3: Interactive 3D Earth (LEO: Hubble & SPHEREx) vs. Sun-Earth L2 (Webb & Roman). */
function OrbitsScene({
  selected,
  onSelect,
  labels,
  earthLabel,
  l2Label,
  leoLabel,
}: {
  selected: MissionKey;
  onSelect: (key: MissionKey) => void;
  labels: Record<MissionKey, string>;
  earthLabel: string;
  l2Label: string;
  leoLabel: string;
}) {
  const hubbleRef = useRef<THREE.Group>(null);
  const spherexRef = useRef<THREE.Group>(null);
  const webbRef = useRef<THREE.Group>(null);
  const romanRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (hubbleRef.current) {
      hubbleRef.current.position.set(-2.3 + Math.cos(t * 0.65) * 1.45, Math.sin(t * 0.65) * 0.22, Math.sin(t * 0.65) * 1.45);
    }
    if (spherexRef.current) {
      spherexRef.current.position.set(-2.3 + Math.cos(t * 0.52 + 2.6) * 1.85, Math.sin(t * 0.52 + 2.6) * 0.85, Math.sin(t * 0.52 + 2.6) * 1.4);
    }
    if (webbRef.current) {
      webbRef.current.position.set(2.85 + Math.cos(t * 0.35) * 0.55, Math.sin(t * 0.35) * 0.55, Math.sin(t * 0.35) * 0.35);
    }
    if (romanRef.current) {
      romanRef.current.position.set(2.85 + Math.cos(t * 0.35 + Math.PI) * 0.65, Math.sin(t * 0.35 + Math.PI) * 0.45, Math.sin(t * 0.35 + Math.PI) * 0.55);
    }
  });

  const makeMarker = (key: MissionKey, ref: React.RefObject<THREE.Group>) => {
    const active = selected === key;
    const color = COLORS[key];
    return (
      <group ref={ref} onClick={() => onSelect(key)}>
        <mesh>
          <sphereGeometry args={[active ? 0.22 : 0.16, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1.1 : 0.6} />
        </mesh>
        <Html position={[0, 0.36, 0]} center distanceFactor={9}>
          <button
            type="button"
            onClick={() => onSelect(key)}
            className={`whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
              active ? "border-starlight bg-deep text-starlight" : "border-line bg-abyss/80 text-mutedstar"
            }`}
            style={{ color: active ? "#e8eefc" : color }}
          >
            {labels[key]}
          </button>
        </Html>
      </group>
    );
  };

  return (
    <group>
      {/* Earth */}
      <group position={[-2.3, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.85, 32, 32]} />
          <meshStandardMaterial color="#1f4fa3" emissive="#102a5c" emissiveIntensity={0.4} roughness={0.5} metalness={0.15} />
        </mesh>
        {/* Subtle atmosphere halo */}
        <mesh>
          <sphereGeometry args={[0.93, 32, 32]} />
          <meshBasicMaterial color="#42D9F5" transparent opacity={0.14} side={THREE.BackSide} />
        </mesh>
        {/* LEO ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.43, 1.47, 64]} />
          <meshBasicMaterial color="#6f9be8" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
        <Html position={[0, -1.25, 0]} center distanceFactor={9}>
          <span className="whitespace-nowrap font-mono text-[10px] text-starlight">{earthLabel} · {leoLabel}</span>
        </Html>
      </group>

      {/* Sun-Earth L2 axis */}
      <Line points={[[-1.4, 0, 0], [2.85, 0, 0]]} color="#93a1c0" dashed dashSize={0.18} gapSize={0.12} lineWidth={1} />

      {/* L2 point halo */}
      <group position={[2.85, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#c8a45c" />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.58, 0.62, 48]} />
          <meshBasicMaterial color="#42D9F5" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
        <Html position={[0, -1.05, 0]} center distanceFactor={9}>
          <span className="whitespace-nowrap font-mono text-[10px] text-gold">{l2Label}</span>
        </Html>
      </group>

      {makeMarker("HST", hubbleRef)}
      {makeMarker("SPHEREX", spherexRef)}
      {makeMarker("JWST", webbRef)}
      {makeMarker("ROMAN", romanRef)}
    </group>
  );
}

/** Combined Three.js interactive viewer: 3D Telescope Inspector, Mirrors & FOV, and Orbits (LEO vs L2). */
export default function MissionsScene3D({
  selected,
  onSelect,
}: {
  selected: MissionKey;
  onSelect: (key: MissionKey) => void;
}) {
  const t = useTranslations("missionsPanel");
  const [mode, setMode] = useState<SceneMode>("inspect");
  const activeProfile = MISSIONS.find((m) => m.key === selected) ?? MISSIONS[0];

  const labels: Record<MissionKey, string> = {
    SPHEREX: t("missions.SPHEREX.short"),
    HST: t("missions.HST.short"),
    JWST: t("missions.JWST.short"),
    ROMAN: t("missions.ROMAN.short"),
  };

  const tabClass = (active: boolean) =>
    `rounded border px-2 py-1 text-xs transition-colors ${
      active ? "border-pulse bg-pulse/20 text-starlight" : "border-line text-mutedstar hover:border-pulse hover:text-starlight"
    }`;

  return (
    <div className="space-y-2 rounded-lg border border-line bg-abyss/70 p-2.5" data-testid="missions-scene-3d">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {(["inspect", "mirrors", "orbits"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={tabClass(mode === m)} onClick={() => setMode(m)}>
              {t(`scene3d.modes.${m}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {MISSIONS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => onSelect(m.key)}
              aria-pressed={selected === m.key}
              className={`rounded border px-1.5 py-0.5 text-[11px] transition-colors ${
                selected === m.key ? `${m.color.border} bg-panel ${m.color.text}` : "border-line text-mutedstar hover:text-starlight"
              }`}
            >
              {labels[m.key]}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[300px] w-full overflow-hidden rounded border border-line/70 bg-[#04070f]">
        <Canvas
          camera={{ position: mode === "inspect" ? [0, 1.4, 4.4] : mode === "mirrors" ? [0, 2.2, 8.2] : [0, 2.6, 8.5], fov: 42 }}
          dpr={[1, 2]}
          gl={{ antialias: true, powerPreference: "low-power" }}
        >
          <color attach="background" args={["#04070f"]} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[5, 6, 5]} intensity={1.4} color="#e8eefc" />
          <pointLight position={[-5, -3, -4]} intensity={0.6} color="#42D9F5" />
          <Stars radius={40} depth={30} count={900} factor={2.5} saturation={0.1} fade speed={0.4} />
          {mode === "inspect" && <InspectScene selected={selected} />}
          {mode === "mirrors" && <MirrorsAndFovScene selected={selected} onSelect={onSelect} labels={labels} />}
          {mode === "orbits" && (
            <OrbitsScene
              selected={selected}
              onSelect={onSelect}
              labels={labels}
              earthLabel={t("scene3d.earth")}
              l2Label={t("scene3d.l2")}
              leoLabel={t("scene3d.leo")}
            />
          )}
          <OrbitControls enablePan={false} minDistance={2.2} maxDistance={14} />
        </Canvas>
        <div className="pointer-events-none absolute bottom-2 left-2 rounded border border-line/70 bg-abyss/80 px-2 py-1 text-[10px] text-mutedstar">
          <span className={`font-semibold ${activeProfile.color.text}`}>{labels[selected]}</span>
          {" · "}
          <span className="font-mono text-starlight">{`${activeProfile.apertureM} m`}</span>
          {" · "}
          <span className="font-mono text-starlight">{`${formatWavelength(activeProfile.waveMinNm)}–${formatWavelength(activeProfile.waveMaxNm)}`}</span>
        </div>
        <div className="pointer-events-none absolute bottom-2 right-2 rounded border border-line/70 bg-abyss/80 px-2 py-1 text-[10px] text-mutedstar">
          {t("scene3d.hint")}
        </div>
      </div>
    </div>
  );
}
