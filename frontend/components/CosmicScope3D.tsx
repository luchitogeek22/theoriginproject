"use client";

import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import { Pause, Play, Rewind, FastForward } from "lucide-react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { useRouter } from "@/i18n/navigation";

export type CosmicScale = "solar" | "galaxy";

interface PlanetDef {
  key: string;
  radius: number;
  orbit: number;
  speed: number;
  color: string;
  phase: number;
  rings?: boolean;
  moon?: boolean;
}

const PLANETS: PlanetDef[] = [
  { key: "mercury", radius: 0.14, orbit: 2.1, speed: 1.6, color: "#9aa0a6", phase: 0.4 },
  { key: "venus", radius: 0.22, orbit: 3.0, speed: 1.15, color: "#d8b47c", phase: 2.1 },
  { key: "earth", radius: 0.25, orbit: 4.2, speed: 0.85, color: "#3b82f6", phase: 0.9, moon: true },
  { key: "mars", radius: 0.18, orbit: 5.4, speed: 0.65, color: "#d96b43", phase: 3.7 },
  { key: "jupiter", radius: 0.52, orbit: 7.4, speed: 0.35, color: "#c99b6d", phase: 1.4 },
  { key: "saturn", radius: 0.44, orbit: 9.6, speed: 0.25, color: "#d9c28c", phase: 4.6, rings: true },
  { key: "uranus", radius: 0.3, orbit: 11.7, speed: 0.17, color: "#7dd3fc", phase: 2.8 },
  { key: "neptune", radius: 0.29, orbit: 13.6, speed: 0.12, color: "#4f7cff", phase: 5.3 },
];

const SHOWCASE_TARGETS = [
  { name: "Barnard's Star", ra: 269.452077, dec: 4.693365, mode: "motion", pos: [2.2, 0.25, 1.4] as [number, number, number] },
  { name: "Epsilon Indi B", ra: 331.044147, dec: -56.782844, mode: "motion", pos: [2.9, -0.35, 2.3] as [number, number, number] },
  { name: "WISE 0855", ra: 133.818908, dec: -7.247048, mode: "motion", pos: [1.5, 0.15, 2.5] as [number, number, number] },
  { name: "RW Aurigae", ra: 76.956526, dec: 30.401438, mode: "brightness", pos: [3.6, 0.5, 0.6] as [number, number, number] },
  { name: "R Draconis", ra: 248.167611, dec: 66.754979, mode: "brightness", pos: [1.2, 0.75, 0.9] as [number, number, number] },
];

const LOCAL_GALAXIES = [
  { key: "m31", pos: [11.5, 4.2, -9.5] as [number, number, number], size: 2.8, color: "#9675FF", arms: 3 },
  { key: "m33", pos: [13.5, 2.4, -5.2] as [number, number, number], size: 1.5, color: "#6f9be8", arms: 2 },
  { key: "lmc", pos: [-3.2, -3.5, 4.2] as [number, number, number], size: 0.95, color: "#42D9F5", arms: 2 },
  { key: "smc", pos: [-1.4, -4.4, 5.1] as [number, number, number], size: 0.62, color: "#7dd3fc", arms: 2 },
];

function OrbitRing({ radius, color = "#243356", opacity = 0.75 }: { radius: number; color?: string; opacity?: number }) {
  const points = useMemo(() => {
    const pts: [number, number, number][] = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, 0, Math.sin(a) * radius]);
    }
    return pts;
  }, [radius]);
  return <Line points={points} color={color} transparent opacity={opacity} lineWidth={1} />;
}

/** Solar System Scope-style 3D view with Sun, 8 planets, Earth+Moon, LEO (HST/SPHEREx) and L2 (JWST/Roman). */
function SolarSystemScene({
  playing,
  speed,
  simTimeRef,
  labels,
  onFocusInfo,
}: {
  playing: boolean;
  speed: number;
  simTimeRef: React.MutableRefObject<number>;
  labels: Record<string, string>;
  onFocusInfo: (id: string) => void;
}) {
  const planetRefs = useRef<Record<string, THREE.Group | null>>({});
  const moonRef = useRef<THREE.Mesh>(null);
  const hubbleRef = useRef<THREE.Mesh>(null);
  const spherexRef = useRef<THREE.Mesh>(null);
  const l2Ref = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (playing) {
      simTimeRef.current += delta * 0.25 * speed;
    }
    const t = simTimeRef.current;

    for (const p of PLANETS) {
      const grp = planetRefs.current[p.key];
      if (!grp) continue;
      const angle = p.phase + t * p.speed;
      grp.position.set(Math.cos(angle) * p.orbit, 0, Math.sin(angle) * p.orbit);

      if (p.key === "earth") {
        if (moonRef.current) {
          const ma = t * 5.2;
          moonRef.current.position.set(Math.cos(ma) * 0.52, Math.sin(ma) * 0.08, Math.sin(ma) * 0.52);
        }
        if (hubbleRef.current) {
          const ha = t * 9.0;
          hubbleRef.current.position.set(Math.cos(ha) * 0.36, 0.07, Math.sin(ha) * 0.36);
        }
        if (spherexRef.current) {
          const sa = t * 7.5 + 2.1;
          spherexRef.current.position.set(Math.cos(sa) * 0.4, Math.sin(sa) * 0.14, Math.sin(sa) * 0.4);
        }
        if (l2Ref.current) {
          // Always positioned on the anti-Sun side beyond Earth's orbit.
          const lx = Math.cos(angle) * 0.95;
          const lz = Math.sin(angle) * 0.95;
          l2Ref.current.position.set(lx, 0, lz);
        }
      }
    }
  });

  return (
    <group>
      {/* Glowing Sun */}
      <group onClick={() => onFocusInfo("sun")}>
        <mesh>
          <sphereGeometry args={[0.92, 32, 32]} />
          <meshBasicMaterial color="#ffcf6e" />
        </mesh>
        <mesh>
          <sphereGeometry args={[1.22, 32, 32]} />
          <meshBasicMaterial color="#ff9d2e" transparent opacity={0.22} side={THREE.BackSide} />
        </mesh>
        <pointLight intensity={2.8} distance={40} decay={0.3} color="#fff2d6" />
        <Html position={[0, -1.25, 0]} center distanceFactor={14}>
          <span className="whitespace-nowrap font-mono text-[10px] text-gold">{labels.sun}</span>
        </Html>
      </group>

      {/* Planets + orbits */}
      {PLANETS.map((p) => (
        <group key={p.key}>
          <OrbitRing radius={p.orbit} color={p.key === "earth" ? "#3b65b8" : "#1f2e4f"} opacity={p.key === "earth" ? 0.9 : 0.65} />
          <group
            ref={(el) => {
              planetRefs.current[p.key] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onFocusInfo(p.key);
            }}
          >
            <mesh>
              <sphereGeometry args={[p.radius, 24, 24]} />
              <meshStandardMaterial color={p.color} roughness={0.65} metalness={0.1} />
            </mesh>
            {p.rings && (
              <mesh rotation={[Math.PI / 2.4, 0.2, 0]}>
                <ringGeometry args={[p.radius * 1.35, p.radius * 2.15, 48]} />
                <meshBasicMaterial color="#c8b384" transparent opacity={0.65} side={THREE.DoubleSide} />
              </mesh>
            )}
            {p.moon && (
              <>
                <mesh ref={moonRef}>
                  <sphereGeometry args={[0.06, 12, 12]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
                </mesh>
                {/* Hubble & SPHEREx in LEO */}
                <mesh ref={hubbleRef}>
                  <sphereGeometry args={[0.04, 10, 10]} />
                  <meshBasicMaterial color="#c8a45c" />
                </mesh>
                <mesh ref={spherexRef}>
                  <sphereGeometry args={[0.04, 10, 10]} />
                  <meshBasicMaterial color="#6f9be8" />
                </mesh>
                {/* Sun-Earth L2 point with Webb & Roman */}
                <group ref={l2Ref}>
                  <mesh>
                    <sphereGeometry args={[0.055, 12, 12]} />
                    <meshBasicMaterial color="#42D9F5" />
                  </mesh>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <ringGeometry args={[0.14, 0.165, 24]} />
                    <meshBasicMaterial color="#9675FF" side={THREE.DoubleSide} transparent opacity={0.8} />
                  </mesh>
                  <Html position={[0, 0.34, 0]} center distanceFactor={13}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFocusInfo("l2");
                      }}
                      className="whitespace-nowrap rounded border border-ion/60 bg-abyss/85 px-1 py-0.5 font-mono text-[9px] text-ion"
                    >
                      {labels.l2Short}
                    </button>
                  </Html>
                </group>
              </>
            )}
            <Html position={[0, p.radius + 0.28, 0]} center distanceFactor={14}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusInfo(p.key);
                }}
                className="whitespace-nowrap font-mono text-[10px] text-starlight/90 hover:text-pulse"
              >
                {labels[p.key]}
              </button>
            </Html>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Procedural spiral galaxy built from GPU particles (`BufferGeometry` + `Points`). */
function SpiralGalaxy({
  count = 5500,
  radius = 8.5,
  arms = 4,
  innerColor = "#ffd99a",
  outerColor = "#4f86ff",
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  spin = 0.04,
  pointSize = 0.06,
}: {
  count?: number;
  radius?: number;
  arms?: number;
  innerColor?: string;
  outerColor?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  spin?: number;
  pointSize?: number;
}) {
  const ref = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cIn = new THREE.Color(innerColor);
    const cOut = new THREE.Color(outerColor);
    // Deterministic PRNG so SSR/CSR stays clean.
    let seed = 1337 + Math.round(radius * 100);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = Math.pow(rand(), 1.35) * radius;
      const arm = (i % arms) / arms;
      const swirl = r * 0.62;
      const angle = arm * Math.PI * 2 + swirl;
      const spread = (rand() - 0.5) * 0.55 * (1 + r * 0.14);
      const height = (rand() - 0.5) * 0.55 * Math.exp(-r / (radius * 0.55));
      pos[i3] = Math.cos(angle) * r + spread;
      pos[i3 + 1] = height;
      pos[i3 + 2] = Math.sin(angle) * r + (rand() - 0.5) * 0.55 * (1 + r * 0.14);

      const mix = cIn.clone().lerp(cOut, Math.min(1, r / radius));
      col[i3] = mix.r;
      col[i3 + 1] = mix.g;
      col[i3 + 2] = mix.b;
    }
    return { positions: pos, colors: col };
  }, [count, radius, arms, innerColor, outerColor]);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * spin;
  });

  return (
    <points ref={ref} position={position} rotation={rotation}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={pointSize} sizeAttenuation vertexColors transparent opacity={0.92} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Galaxy & Local Group scale view with real observatory showcase targets clickable to Time Explorer. */
function GalaxyScene({
  playing,
  labels,
  onOpenTarget,
}: {
  playing: boolean;
  labels: Record<string, string>;
  onOpenTarget: (t: (typeof SHOWCASE_TARGETS)[number]) => void;
}) {
  return (
    <group>
      {/* Milky Way */}
      <SpiralGalaxy count={6500} radius={7.5} arms={4} spin={playing ? 0.035 : 0} pointSize={0.07} />
      <Html position={[0, 1.35, 0]} center distanceFactor={16}>
        <span className="whitespace-nowrap rounded border border-gold/40 bg-abyss/75 px-1.5 py-0.5 font-mono text-[10px] text-gold">
          {labels.milkyWay}
        </span>
      </Html>

      {/* Sun position in Orion Spur */}
      <group position={[2.6, 0.05, 1.9]}>
        <mesh>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshBasicMaterial color="#ffcf6e" />
        </mesh>
        <Html position={[0, -0.45, 0]} center distanceFactor={14}>
          <span className="whitespace-nowrap font-mono text-[9px] text-gold">{labels.sunMarker}</span>
        </Html>
      </group>

      {/* Real showcase targets */}
      {SHOWCASE_TARGETS.map((tgt) => (
        <group key={tgt.name} position={tgt.pos} onClick={() => onOpenTarget(tgt)}>
          <mesh>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshBasicMaterial color="#42D9F5" />
          </mesh>
          <Html position={[0, 0.34, 0]} center distanceFactor={13}>
            <button
              type="button"
              onClick={() => onOpenTarget(tgt)}
              className="whitespace-nowrap rounded border border-ion/50 bg-abyss/85 px-1.5 py-0.5 font-mono text-[9px] text-starlight hover:border-pulse"
            >
              {tgt.name}
            </button>
          </Html>
        </group>
      ))}

      {/* Neighboring Local Group galaxies (compressed illustrative positions) */}
      {LOCAL_GALAXIES.map((g) => (
        <group key={g.key} position={g.pos}>
          <SpiralGalaxy
            count={1400}
            radius={g.size}
            arms={g.arms}
            innerColor="#f8e8c8"
            outerColor={g.color}
            rotation={[0.55, 0.25, 0.35]}
            spin={playing ? 0.025 : 0}
            pointSize={0.055}
          />
          <Html position={[0, g.size * 0.65, 0]} center distanceFactor={18}>
            <span className="whitespace-nowrap font-mono text-[10px] text-starlight/85">{labels[g.key]}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}

/** Combined Solar System Scope + Milky Way / Local Group 3D explorer for Living Sky. */
export default function CosmicScope3D() {
  const t = useTranslations("cosmicScope");
  const router = useRouter();
  const [scale, setScale] = useState<CosmicScale>("solar");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [focusId, setFocusId] = useState<string>("earth");
  const simTimeRef = useRef(0);

  const labels: Record<string, string> = {
    sun: t("bodies.sun"),
    mercury: t("bodies.mercury"),
    venus: t("bodies.venus"),
    earth: t("bodies.earth"),
    mars: t("bodies.mars"),
    jupiter: t("bodies.jupiter"),
    saturn: t("bodies.saturn"),
    uranus: t("bodies.uranus"),
    neptune: t("bodies.neptune"),
    l2Short: t("bodies.l2Short"),
    milkyWay: t("galaxies.milkyWay"),
    sunMarker: t("galaxies.sunMarker"),
    m31: t("galaxies.m31"),
    m33: t("galaxies.m33"),
    lmc: t("galaxies.lmc"),
    smc: t("galaxies.smc"),
  };

  const openTarget = (tgt: (typeof SHOWCASE_TARGETS)[number]) => {
    const q = new URLSearchParams({
      ra: tgt.ra.toFixed(6),
      dec: tgt.dec.toFixed(6),
      fov: "6",
      mode: tgt.mode,
      name: tgt.name,
    });
    router.push(`/time-explorer?${q.toString()}`);
  };

  const speeds = [0.5, 1, 3, 8];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#03050c]" data-testid="cosmic-scope-3d">
      <Canvas
        camera={{ position: scale === "solar" ? [0, 12, 22] : [0, 11, 21], fov: 45 }}
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: "low-power" }}
      >
        <color attach="background" args={["#03050c"]} />
        <ambientLight intensity={0.35} />
        <Stars radius={90} depth={50} count={2500} factor={3.2} saturation={0.1} fade speed={0.25} />
        {scale === "solar" ? (
          <SolarSystemScene
            playing={playing}
            speed={speed}
            simTimeRef={simTimeRef}
            labels={labels}
            onFocusInfo={setFocusId}
          />
        ) : (
          <GalaxyScene playing={playing} labels={labels} onOpenTarget={openTarget} />
        )}
        <OrbitControls enablePan minDistance={3} maxDistance={48} />
      </Canvas>

      {/* Top-right scale selector */}
      <div className="absolute right-3 top-3 flex gap-1.5 rounded-lg border border-line bg-abyss/85 p-1 backdrop-blur">
        {(["solar", "galaxy"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScale(s)}
            aria-pressed={scale === s}
            className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
              scale === s ? "bg-pulse text-starlight" : "text-mutedstar hover:text-starlight"
            }`}
          >
            {t(`scales.${s}`)}
          </button>
        ))}
      </div>

      {/* Bottom info & Solar System Scope-style playback bar */}
      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-abyss/85 px-3 py-2 text-xs text-mutedstar backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeed((v) => Math.max(0.5, speeds[Math.max(0, speeds.indexOf(v) - 1)]))}
            aria-label={t("controls.slower")}
            className="rounded border border-line p-1 text-starlight hover:border-pulse"
          >
            <Rewind size={13} />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? t("controls.pause") : t("controls.play")}
            className="rounded border border-pulse bg-pulse/20 p-1 text-starlight hover:bg-pulse/30"
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            onClick={() => setSpeed((v) => speeds[Math.min(speeds.length - 1, speeds.indexOf(v) + 1)])}
            aria-label={t("controls.faster")}
            className="rounded border border-line p-1 text-starlight hover:border-pulse"
          >
            <FastForward size={13} />
          </button>
          <span className="font-mono text-[11px] text-starlight">{`${speed}x`}</span>
        </div>

        <p className="truncate text-[11px] text-starlight">
          {scale === "solar" ? t(`info.${focusId}` as Parameters<typeof t>[0]) : t("galaxyHint")}
        </p>

        <span className="text-[10px] text-gold">{t("illustrativeBadge")}</span>
      </div>
    </div>
  );
}
