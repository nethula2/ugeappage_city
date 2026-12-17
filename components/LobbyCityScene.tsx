"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface TowerSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  shade: string;
  crown?: boolean;
  spire?: boolean;
  seed: number;
}

function createWindowTexture(seed: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#08080a";
  ctx.fillRect(0, 0, 128, 256);

  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  for (let y = 10; y < 246; y += 12) {
    for (let x = 8; x < 120; x += 14) {
      const lit = rand();
      if (lit > 0.62) {
        ctx.fillStyle = lit > 0.88 ? "#E8C574" : "#abeb17";
        ctx.globalAlpha = 0.45 + rand() * 0.45;
        ctx.fillRect(x, y, 8, 6);
      } else if (lit > 0.48) {
        ctx.fillStyle = "#3A3224";
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x, y, 8, 6);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const TOWERS: TowerSpec[] = [
  { x: 0, z: 0, w: 2.1, d: 2.1, h: 7.4, shade: "#111114", crown: true, spire: true, seed: 11 },
  { x: -2.4, z: 0.6, w: 1.6, d: 1.6, h: 5.2, shade: "#0d0d10", crown: true, seed: 23 },
  { x: 2.3, z: -0.7, w: 1.7, d: 1.5, h: 5.8, shade: "#141418", crown: true, seed: 37 },
  { x: -0.6, z: -2.5, w: 1.8, d: 1.6, h: 4.9, shade: "#0f0f12", seed: 41 },
  { x: 0.8, z: 2.4, w: 1.5, d: 1.7, h: 4.4, shade: "#121216", crown: true, seed: 53 },
  { x: -3.2, z: -2.2, w: 1.4, d: 1.4, h: 3.4, shade: "#0c0c0e", seed: 67 },
  { x: 3.1, z: 2.1, w: 1.4, d: 1.5, h: 3.8, shade: "#131317", seed: 71 },
  { x: -2.6, z: 3.0, w: 1.3, d: 1.2, h: 2.8, shade: "#101013", seed: 83 },
  { x: 2.7, z: -3.0, w: 1.3, d: 1.3, h: 3.1, shade: "#0e0e11", seed: 97 },
  { x: -4.6, z: 0.4, w: 1.2, d: 1.4, h: 2.3, shade: "#0b0b0d", seed: 101 },
  { x: 4.5, z: -0.4, w: 1.2, d: 1.3, h: 2.6, shade: "#0d0d10", seed: 113 },
  { x: 0.4, z: -4.6, w: 1.4, d: 1.2, h: 2.4, shade: "#0b0b0d", seed: 127 },
  { x: -0.5, z: 4.5, w: 1.3, d: 1.2, h: 2.2, shade: "#0e0e11", seed: 131 },
  { x: -4.2, z: 3.2, w: 1.1, d: 1.1, h: 1.8, shade: "#0a0a0c", seed: 149 },
  { x: 4.1, z: 3.4, w: 1.1, d: 1.1, h: 1.9, shade: "#0c0c0f", seed: 157 },
  { x: 4.0, z: -3.6, w: 1.1, d: 1.1, h: 2.0, shade: "#0a0a0c", seed: 163 },
  { x: -4.0, z: -3.8, w: 1.2, d: 1.1, h: 1.7, shade: "#0b0b0e", seed: 179 }
];

function CityTower({ spec }: { spec: TowerSpec }) {
  const winTex = useMemo(() => createWindowTexture(spec.seed), [spec.seed]);

  useEffect(() => {
    return () => {
      winTex?.dispose();
    };
  }, [winTex]);

  return (
    <group position={[spec.x, spec.h / 2, spec.z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[spec.w, spec.h, spec.d]} />
        <meshStandardMaterial
          color={spec.shade}
          roughness={0.78}
          metalness={0.22}
          emissive="#abeb17"
          emissiveMap={winTex ?? undefined}
          emissiveIntensity={0.85}
        />
      </mesh>
      {spec.crown && (
        <mesh position={[0, spec.h / 2 + 0.08, 0]}>
          <boxGeometry args={[spec.w * 0.84, 0.16, spec.d * 0.84]} />
          <meshStandardMaterial
            color="#181510"
            roughness={0.45}
            metalness={0.65}
          />
        </mesh>
      )}
      {spec.crown && (
        <mesh position={[0, spec.h / 2 + 0.02, 0]}>
          <boxGeometry args={[spec.w + 0.03, 0.04, spec.d + 0.03]} />
          <meshBasicMaterial color="#abeb17" />
        </mesh>
      )}
      {spec.spire && (
        <mesh position={[0, spec.h / 2 + 0.85, 0]}>
          <cylinderGeometry args={[0.02, 0.06, 1.4, 8]} />
          <meshStandardMaterial color="#abeb17" roughness={0.3} metalness={0.8} />
        </mesh>
      )}
    </group>
  );
}

function CityCluster({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.09;
    }
  });

  return (
    <group ref={groupRef} position={[0, -1.4, 0]}>
      {/* Matte obsidian plinth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial color="#030303" roughness={0.35} metalness={0.65} />
      </mesh>

      {/* Faint architectural grid */}
      <gridHelper args={[26, 26, "#2A2212", "#131313"]} position={[0, 0.005, 0]} />

      {/* Fine antique gold ring around downtown */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[5.8, 5.86, 96]} />
        <meshBasicMaterial color="#abeb17" transparent opacity={0.45} />
      </mesh>

      {TOWERS.map((spec, idx) => (
        <CityTower key={idx} spec={spec} />
      ))}
    </group>
  );
}

export default function LobbyCityScene({ className = "" }: { className?: string }) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[8px] border border-[#1F1F1F] bg-black ${className}`}
      aria-label="3D rotating city skyline"
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [9.5, 6.2, 10.5], fov: 36, near: 0.5, far: 60 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#000000"]} />
        <fog attach="fog" args={["#000000", 12, 28]} />

        <ambientLight intensity={0.25} color="#a0a8b8" />
        {/* Warm antique gold rim light */}
        <directionalLight
          position={[-8, 12, -6]}
          intensity={1.65}
          color="#E5C068"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        {/* Subtle cool fill light */}
        <directionalLight position={[10, 6, 8]} intensity={0.45} color="#6E7F94" />
        {/* Downtown warm core */}
        <pointLight position={[0, 3.5, 0]} intensity={6} distance={14} color="#abeb17" />

        <CityCluster reducedMotion={reducedMotion} />
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/90 to-transparent" />
      <div className="pointer-events-none absolute bottom-3 left-3.5 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#8A8A8A]">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#abeb17]" />
        Metropolitan Sector · Live Model
      </div>
    </div>
  );
}
