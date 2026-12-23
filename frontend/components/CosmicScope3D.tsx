"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import { FastForward, Pause, Play, Rewind, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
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
  { key: "earth", radius: 0.26, orbit: 4.2, speed: 0.85, color: "#3b82f6", phase: 0.9, moon: true },
  { key: "mars", radius: 0.18, orbit: 5.4, speed: 0.65, color: "#d96b43", phase: 3.7 },
  { key: "jupiter", radius: 0.56, orbit: 7.6, speed: 0.35, color: "#c99b6d", phase: 1.4 },
  { key: "saturn", radius: 0.46, orbit: 9.8, speed: 0.25, color: "#d9c28c", phase: 4.6, rings: true },
  { key: "uranus", radius: 0.31, orbit: 11.9, speed: 0.17, color: "#7dd3fc", phase: 2.8 },
  { key: "neptune", radius: 0.3, orbit: 13.8, speed: 0.12, color: "#4f7cff", phase: 5.3 },
];

const SHOWCASE_TARGETS = [
  { name: "Barnard's Star", ra: 269.452077, dec: 4.693365, mode: "motion", pos: [2.2, 0.25, 1.4] as [number, number, number] },
  { name: "Epsilon Indi B", ra: 331.044147, dec: -56.782844, mode: "motion", pos: [2.9, -0.35, 2.3] as [number, number, number] },
  { name: "WISE 0855", ra: 133.818908, dec: -7.247048, mode: "motion", pos: [1.5, 0.15, 2.5] as [number, number, number] },
  { name: "RW Aurigae", ra: 76.956526, dec: 30.401438, mode: "brightness", pos: [3.6, 0.5, 0.6] as [number, number, number] },
  { name: "R Draconis", ra: 248.167611, dec: 66.754979, mode: "brightness", pos: [1.2, 0.75, 0.9] as [number, number, number] },
];

const LOCAL_GALAXIES = [
  { key: "m31", pos: [12.0, 4.4, -9.8] as [number, number, number], size: 3.1, color: "#9675FF", inner: "#ffe8c6", arms: 3 },
  { key: "m33", pos: [14.2, 2.5, -5.0] as [number, number, number], size: 1.65, color: "#6f9be8", inner: "#dbeafe", arms: 2 },
  { key: "lmc", pos: [-3.6, -3.4, 4.4] as [number, number, number], size: 1.05, color: "#42D9F5", inner: "#e0f2fe", arms: 2 },
  { key: "smc", pos: [-1.5, -4.5, 5.4] as [number, number, number], size: 0.68, color: "#7dd3fc", inner: "#e0f2fe", arms: 2 },
];

/** Soft radial glow sprite texture so stars, galaxies and coronas render luminously instead of squares. */
function createGlowTexture(inner = "rgba(255,255,255,1)", mid = "rgba(255,255,255,0.45)") {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.28, mid);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic procedural surface textures for each planet (no external assets needed). */
function createPlanetTexture(key: string): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const palettes: Record<string, string[]> = {
      mercury: ["#6e737b", "#8a9099", "#5c6066", "#9fa5ad"],
      venus: ["#c99f62", "#e0c28f", "#b6884e", "#ebd3a7"],
      earth: ["#17479e", "#1d5ec4", "#2e8b57", "#1e6bd6"],
      mars: ["#a64628", "#cc623a", "#85341c", "#de7b4f"],
      jupiter: ["#b08358", "#d9bc98", "#8f5e39", "#e6d2b5", "#a36c46"],
      saturn: ["#c9b07c", "#e6d5ab", "#b59a66", "#f0e3c2"],
      uranus: ["#68c2e0", "#89d9f0", "#56abc7", "#a5e6f7"],
      neptune: ["#264eb8", "#3e6ce0", "#1b3a8f", "#5e89f2"],
    };
    const colors = palettes[key] ?? ["#64748b", "#94a3b8"];
    if (key === "jupiter" || key === "saturn" || key === "uranus" || key === "neptune" || key === "venus") {
      for (let y = 0; y < h; y++) {
        const idx = Math.floor((y / h) * colors.length * 2.5) % colors.length;
        ctx.fillStyle = colors[idx];
        ctx.fillRect(0, y, w, 1);
      }
      ctx.globalAlpha = 0.2;
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, (i * 7) % h, w, 3 + (i % 5));
      }
      if (key === "jupiter") {
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = "#b55233";
        ctx.beginPath();
        ctx.ellipse(w * 0.62, h * 0.63, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (key === "earth") {
      ctx.fillStyle = "#144296";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2b8a5b";
      const blobs = [
        [45, 42, 26, 18], [95, 58, 18, 22], [150, 38, 30, 16], [195, 72, 22, 16], [115, 25, 20, 12],
      ];
      for (const [cx, cy, rx, ry] of blobs) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(0, 0, w, 8);
      ctx.fillRect(0, h - 8, w, 8);
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 23) % w, 18 + ((i * 19) % (h - 36)), 18, 3.5, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc((i * 47) % w, (i * 29) % h, 4 + (i % 10), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function OrbitRing({ radius, color = "#243356", opacity = 0.7 }: { radius: number; color?: string; opacity?: number }) {
  const points = useMemo(() => {
    const pts: [number, number, number][] = [];
    const segs = 112;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, 0, Math.sin(a) * radius]);
    }
    return pts;
  }, [radius]);
  return <Line points={points} color={color} transparent opacity={opacity} lineWidth={1} />;
}

/** Faint GPU particle asteroid belt between Mars and Jupiter. */
function AsteroidBelt({ playing }: { playing: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 900;
    const arr = new Float32Array(count * 3);
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      const r = 6.05 + rand() * 0.85;
      const a = rand() * Math.PI * 2;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = (rand() - 0.5) * 0.25;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (playing && ref.current) ref.current.rotation.y += delta * 0.03;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.045} color="#9aa4b8" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

/** Smoothly glides the camera to the requested target & distance while allowing user OrbitControls. */
function CameraRig({
  controlsRef,
  targetVec,
  zoomDist,
  transitionSignal,
  focusRef,
}: {
  controlsRef: React.RefObject<OrbitControlsImpl>;
  targetVec: React.MutableRefObject<THREE.Vector3>;
  zoomDist: number;
  transitionSignal: number;
  focusRef: React.MutableRefObject<THREE.Object3D | null>;
}) {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(0, 12, 22));
  const animating = useRef(false);

  useEffect(() => {
    animating.current = true;
  }, [transitionSignal, zoomDist]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (focusRef.current) {
      focusRef.current.getWorldPosition(targetVec.current);
    }
    controls.target.lerp(targetVec.current, Math.min(1, delta * 5));
    if (animating.current) {
      const dir = camera.position.clone().sub(controls.target).normalize();
      if (dir.lengthSq() < 0.001) dir.set(0, 0.5, 1).normalize();
      desiredPos.current.copy(controls.target).addScaledVector(dir, zoomDist);
      camera.position.lerp(desiredPos.current, Math.min(1, delta * 4.5));
      if (camera.position.distanceTo(desiredPos.current) < 0.08) {
        animating.current = false;
      }
    }
    controls.update();
  });

  return null;
}

/** Solar System Scope-style 3D view with procedural planet textures, asteroid belt, Sun corona, LEO and L2. */
function SolarSystemScene({
  playing,
  speed,
  simTimeRef,
  labels,
  onSelectBody,
  sunGlow,
}: {
  playing: boolean;
  speed: number;
  simTimeRef: React.MutableRefObject<number>;
  labels: Record<string, string>;
  onSelectBody: (id: string, obj: THREE.Object3D | null, dist: number) => void;
  sunGlow: THREE.CanvasTexture;
}) {
  const planetRefs = useRef<Record<string, THREE.Group | null>>({});
  const moonRef = useRef<THREE.Mesh>(null);
  const hubbleRef = useRef<THREE.Mesh>(null);
  const spherexRef = useRef<THREE.Mesh>(null);
  const l2Ref = useRef<THREE.Group>(null);
  const sunRef = useRef<THREE.Group>(null);

  const textures = useMemo(() => {
    const map: Record<string, THREE.CanvasTexture> = {};
    for (const p of PLANETS) map[p.key] = createPlanetTexture(p.key);
    return map;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((tex) => tex.dispose());
    };
  }, [textures]);

  useFrame((_, delta) => {
    if (playing) simTimeRef.current += delta * 0.25 * speed;
    const t = simTimeRef.current;

    for (const p of PLANETS) {
      const grp = planetRefs.current[p.key];
      if (!grp) continue;
      const angle = p.phase + t * p.speed;
      grp.position.set(Math.cos(angle) * p.orbit, 0, Math.sin(angle) * p.orbit);
      const mesh = grp.children[0];
      if (mesh && playing) mesh.rotation.y += delta * 0.45;

      if (p.key === "earth") {
        if (moonRef.current) {
          const ma = t * 5.2;
          moonRef.current.position.set(Math.cos(ma) * 0.54, Math.sin(ma) * 0.08, Math.sin(ma) * 0.54);
        }
        if (hubbleRef.current) {
          const ha = t * 9.0;
          hubbleRef.current.position.set(Math.cos(ha) * 0.37, 0.08, Math.sin(ha) * 0.37);
        }
        if (spherexRef.current) {
          const sa = t * 7.5 + 2.1;
          spherexRef.current.position.set(Math.cos(sa) * 0.41, Math.sin(sa) * 0.14, Math.sin(sa) * 0.41);
        }
        if (l2Ref.current) {
          l2Ref.current.position.set(Math.cos(angle) * 0.98, 0, Math.sin(angle) * 0.98);
        }
      }
    }
  });

  return (
    <group>
      {/* Glowing Sun with radial corona sprite */}
      <group ref={sunRef} onClick={() => onSelectBody("sun", sunRef.current, 6)}>
        <mesh>
          <sphereGeometry args={[0.92, 32, 32]} />
          <meshBasicMaterial color="#ffe08a" />
        </mesh>
        <sprite scale={[5.4, 5.4, 1]}>
          <spriteMaterial map={sunGlow} color="#ffae42" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <pointLight intensity={3.2} distance={48} decay={0.25} color="#fff4d6" />
        <Html position={[0, -1.25, 0]} center distanceFactor={14}>
          <span className="whitespace-nowrap font-mono text-[10px] text-gold">{labels.sun}</span>
        </Html>
      </group>

      <AsteroidBelt playing={playing} />

      {/* Planets + orbits */}
      {PLANETS.map((p) => (
        <group key={p.key}>
          <OrbitRing radius={p.orbit} color={p.key === "earth" ? "#3b65b8" : "#1f2e4f"} opacity={p.key === "earth" ? 0.9 : 0.6} />
          <group
            ref={(el) => {
              planetRefs.current[p.key] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectBody(p.key, planetRefs.current[p.key], Math.max(2.6, p.radius * 7));
            }}
          >
            <mesh>
              <sphereGeometry args={[p.radius, 32, 32]} />
              <meshStandardMaterial map={textures[p.key]} roughness={0.7} metalness={0.08} />
            </mesh>
            {p.key === "earth" && (
              <mesh>
                <sphereGeometry args={[p.radius * 1.14, 24, 24]} />
                <meshBasicMaterial color="#42D9F5" transparent opacity={0.2} side={THREE.BackSide} />
              </mesh>
            )}
            {p.rings && (
              <mesh rotation={[Math.PI / 2.35, 0.2, 0]}>
                <ringGeometry args={[p.radius * 1.35, p.radius * 2.25, 64]} />
                <meshBasicMaterial color="#d9c394" transparent opacity={0.72} side={THREE.DoubleSide} />
              </mesh>
            )}
            {p.moon && (
              <>
                <mesh ref={moonRef}>
                  <sphereGeometry args={[0.06, 12, 12]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
                </mesh>
                <mesh ref={hubbleRef}>
                  <sphereGeometry args={[0.045, 12, 12]} />
                  <meshBasicMaterial color="#c8a45c" />
                </mesh>
                <mesh ref={spherexRef}>
                  <sphereGeometry args={[0.045, 12, 12]} />
                  <meshBasicMaterial color="#6f9be8" />
                </mesh>
                <group ref={l2Ref}>
                  <mesh>
                    <sphereGeometry args={[0.06, 12, 12]} />
                    <meshBasicMaterial color="#42D9F5" />
                  </mesh>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <ringGeometry args={[0.15, 0.175, 24]} />
                    <meshBasicMaterial color="#9675FF" side={THREE.DoubleSide} transparent opacity={0.85} />
                  </mesh>
                  <Html position={[0, 0.36, 0]} center distanceFactor={13}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBody("l2", l2Ref.current, 2.8);
                      }}
                      className="whitespace-nowrap rounded border border-ion/60 bg-abyss/85 px-1 py-0.5 font-mono text-[9px] text-ion"
                    >
                      {labels.l2Short}
                    </button>
                  </Html>
                </group>
              </>
            )}
            <Html position={[0, p.radius + 0.3, 0]} center distanceFactor={14}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBody(p.key, planetRefs.current[p.key], Math.max(2.6, p.radius * 7));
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

/** Procedural spiral galaxy built from soft luminous GPU particles + glowing core sprite. */
function SpiralGalaxy({
  count = 6500,
  radius = 8.0,
  arms = 4,
  innerColor = "#ffe2a8",
  outerColor = "#4f86ff",
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  spin = 0.04,
  pointSize = 0.16,
  glowMap,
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
  glowMap: THREE.CanvasTexture;
}) {
  const ref = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cIn = new THREE.Color(innerColor);
    const cOut = new THREE.Color(outerColor);
    let seed = 1337 + Math.round(radius * 100);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = Math.pow(rand(), 1.4) * radius;
      const arm = (i % arms) / arms;
      const swirl = r * 0.65;
      const angle = arm * Math.PI * 2 + swirl;
      const spread = (rand() - 0.5) * 0.55 * (1 + r * 0.16);
      const height = (rand() - 0.5) * 0.6 * Math.exp(-r / (radius * 0.5));
      pos[i3] = Math.cos(angle) * r + spread;
      pos[i3 + 1] = height;
      pos[i3 + 2] = Math.sin(angle) * r + (rand() - 0.5) * 0.55 * (1 + r * 0.16);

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
    <group position={position} rotation={rotation}>
      <points ref={ref}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowMap}
          size={pointSize}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.9}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <sprite scale={[radius * 0.72, radius * 0.72, 1]}>
        <spriteMaterial map={glowMap} color={innerColor} transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

/** Galaxy & Local Group scale view with luminous spiral galaxies and clickable real targets. */
function GalaxyScene({
  playing,
  labels,
  glowMap,
  onOpenTarget,
}: {
  playing: boolean;
  labels: Record<string, string>;
  glowMap: THREE.CanvasTexture;
  onOpenTarget: (t: (typeof SHOWCASE_TARGETS)[number]) => void;
}) {
  return (
    <group>
      <SpiralGalaxy count={7000} radius={7.8} arms={4} spin={playing ? 0.032 : 0} pointSize={0.22} glowMap={glowMap} />
      <Html position={[0, 1.45, 0]} center distanceFactor={16}>
        <span className="whitespace-nowrap rounded border border-gold/40 bg-abyss/80 px-1.5 py-0.5 font-mono text-[10px] text-gold">
          {labels.milkyWay}
        </span>
      </Html>

      <group position={[2.6, 0.05, 1.9]}>
        <mesh>
          <sphereGeometry args={[0.13, 16, 16]} />
          <meshBasicMaterial color="#ffcf6e" />
        </mesh>
        <sprite scale={[0.9, 0.9, 1]}>
          <spriteMaterial map={glowMap} color="#ffcf6e" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <Html position={[0, -0.45, 0]} center distanceFactor={14}>
          <span className="whitespace-nowrap font-mono text-[9px] text-gold">{labels.sunMarker}</span>
        </Html>
      </group>

      {SHOWCASE_TARGETS.map((tgt) => (
        <group key={tgt.name} position={tgt.pos} onClick={() => onOpenTarget(tgt)}>
          <mesh>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshBasicMaterial color="#42D9F5" />
          </mesh>
          <Html position={[0, 0.36, 0]} center distanceFactor={13}>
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

      {LOCAL_GALAXIES.map((g) => (
        <group key={g.key} position={g.pos}>
          <SpiralGalaxy
            count={1600}
            radius={g.size}
            arms={g.arms}
            innerColor={g.inner}
            outerColor={g.color}
            rotation={[0.55, 0.25, 0.35]}
            spin={playing ? 0.025 : 0}
            pointSize={0.18}
            glowMap={glowMap}
          />
          <Html position={[0, g.size * 0.65, 0]} center distanceFactor={18}>
            <span className="whitespace-nowrap font-mono text-[10px] text-starlight/90">{labels[g.key]}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}

/** Combined Solar System Scope + Milky Way / Local Group 3D explorer with fly-to zoom & luminous glow. */
export default function CosmicScope3D({
  scale: controlledScale,
  onScaleChange,
  onOpenTarget,
}: {
  scale?: CosmicScale;
  onScaleChange?: (next: CosmicScale) => void;
  onOpenTarget?: (tgt: { name: string; ra: number; dec: number; mode: string }) => void;
} = {}) {
  const t = useTranslations("cosmicScope");
  const router = useRouter();
  const [internalScale, setInternalScale] = useState<CosmicScale>("solar");
  const scale = controlledScale ?? internalScale;
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [focusId, setFocusId] = useState<string>("earth");
  const [zoomDist, setZoomDist] = useState(24);
  const [transitionSignal, setTransitionSignal] = useState(0);
  const [simDate, setSimDate] = useState("2026-12-23");

  const simTimeRef = useRef(0);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const targetVec = useRef(new THREE.Vector3(0, 0, 0));
  const focusRef = useRef<THREE.Object3D | null>(null);

  const glowMap = useMemo(() => createGlowTexture(), []);
  useEffect(() => () => glowMap.dispose(), [glowMap]);

  useEffect(() => {
    focusRef.current = null;
    targetVec.current.set(0, 0, 0);
    setZoomDist(scale === "solar" ? 24 : 23);
    setTransitionSignal((s) => s + 1);
  }, [scale]);

  useEffect(() => {
    if (!playing) return;
    const baseMs = Date.UTC(2026, 11, 23);
    const id = setInterval(() => {
      const daysOffset = Math.round(simTimeRef.current * 45);
      setSimDate(new Date(baseMs + daysOffset * 86_400_000).toISOString().slice(0, 10));
    }, 350);
    return () => clearInterval(id);
  }, [playing]);

  const handleScaleChange = (next: CosmicScale) => {
    if (onScaleChange) onScaleChange(next);
    else setInternalScale(next);
  };

  const handleSelectBody = (id: string, obj: THREE.Object3D | null, dist: number) => {
    setFocusId(id);
    focusRef.current = obj;
    setZoomDist(dist);
    setTransitionSignal((s) => s + 1);
  };

  const resetView = () => {
    focusRef.current = null;
    targetVec.current.set(0, 0, 0);
    setZoomDist(scale === "solar" ? 24 : 23);
    setTransitionSignal((s) => s + 1);
  };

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
    if (onOpenTarget) {
      onOpenTarget(tgt);
      return;
    }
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
    <div className="relative h-full w-full overflow-hidden bg-[#02040a]" data-testid="cosmic-scope-3d">
      <Canvas
        camera={{ position: [0, 12, 22], fov: 45 }}
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: "low-power" }}
      >
        <color attach="background" args={["#02040a"]} />
        <ambientLight intensity={0.42} />
        <Stars radius={100} depth={60} count={3200} factor={3.6} saturation={0.18} fade speed={0.25} />
        {scale === "solar" ? (
          <SolarSystemScene
            playing={playing}
            speed={speed}
            simTimeRef={simTimeRef}
            labels={labels}
            sunGlow={glowMap}
            onSelectBody={handleSelectBody}
          />
        ) : (
          <GalaxyScene playing={playing} labels={labels} glowMap={glowMap} onOpenTarget={openTarget} />
        )}
        <OrbitControls ref={controlsRef} enablePan minDistance={2.2} maxDistance={52} />
        <CameraRig
          controlsRef={controlsRef}
          targetVec={targetVec}
          zoomDist={zoomDist}
          transitionSignal={transitionSignal}
          focusRef={focusRef}
        />
      </Canvas>

      {/* Top-right scale selector (only when uncontrolled) */}
      {!controlledScale && (
        <div className="absolute right-3 top-3 flex gap-1.5 rounded-lg border border-line bg-abyss/85 p-1 backdrop-blur">
          {(["solar", "galaxy"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleScaleChange(s)}
              aria-pressed={scale === s}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                scale === s ? "bg-pulse text-starlight" : "text-mutedstar hover:text-starlight"
              }`}
            >
              {t(`scales.${s}`)}
            </button>
          ))}
        </div>
      )}

      {/* Right-side vertical zoom rail */}
      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-lg border border-line bg-abyss/80 px-2 py-3 backdrop-blur">
        <span className="font-mono text-[9px] text-mutedstar">{t("controls.zoom")}</span>
        <input
          type="range"
          min={3}
          max={44}
          step={0.5}
          value={47 - zoomDist}
          onChange={(e) => {
            setZoomDist(47 - Number(e.target.value));
            setTransitionSignal((s) => s + 1);
          }}
          aria-label={t("controls.zoom")}
          className="h-28 w-4 cursor-pointer accent-[#6f9be8]"
          style={{ writingMode: "vertical-lr", direction: "rtl" }}
        />
        <button
          type="button"
          onClick={resetView}
          aria-label={t("controls.resetView")}
          title={t("controls.resetView")}
          className="rounded border border-line p-1 text-starlight hover:border-pulse"
        >
          <RotateCcw size={12} />
        </button>
      </div>

      {/* Bottom playback & info bar */}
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
          <span className="border-l border-line pl-2 font-mono text-[11px] text-gold">{simDate}</span>
        </div>

        <p className="truncate text-[11px] text-starlight">
          {scale === "solar" ? t(`info.${focusId}` as Parameters<typeof t>[0]) : t("galaxyHint")}
        </p>

        <span className="text-[10px] text-gold">{t("illustrativeBadge")}</span>
      </div>
    </div>
  );
}
