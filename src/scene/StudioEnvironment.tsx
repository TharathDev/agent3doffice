import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import type { MeetingSession } from '../../shared/types';
import { MEETING_TABLE_CENTER } from './roomLayout';
import { PixelWallArt } from './PixelWallArt';
import { shadeHex, type RoomThemeConfig } from './roomTheme';

function PottedPlant({
  position,
  tall,
  potColor = '#dfd4c3',
}: {
  position: [number, number, number];
  tall?: boolean;
  potColor?: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, tall ? 0.48 : 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.21, tall ? 0.96 : 0.68, 12]} />
        <meshStandardMaterial color={potColor} roughness={0.78} />
      </mesh>
      <mesh position={[0, tall ? 0.95 : 0.67, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.04, 10]} />
        <meshStandardMaterial color="#4a3728" roughness={0.95} />
      </mesh>
      {[
        { rx: 0.14, rz: 0.12, h: tall ? 1.15 : 0.78, c: '#6fb3a6' },
        { rx: -0.16, rz: 0.08, h: tall ? 1.05 : 0.72, c: '#5da698' },
        { rx: 0.05, rz: -0.18, h: tall ? 1.28 : 0.86, c: '#7bc4b6' },
        { rx: -0.06, rz: -0.05, h: tall ? 0.92 : 0.65, c: '#4d9486' },
      ].map((leaf, idx) => (
        <mesh
          key={idx}
          position={[0, (tall ? 0.96 : 0.68) + leaf.h / 2 - 0.06, 0]}
          rotation={[leaf.rx, idx * 1.1, leaf.rz]}
          castShadow
        >
          <coneGeometry args={[0.1, leaf.h, 4]} />
          <meshStandardMaterial color={leaf.c} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Lush indoor fiddle-leaf / monstera tree in a warm ceramic pot */
function FiddleLeafTree({
  position,
  scale = 1,
  potColor = '#c97a58',
}: {
  position: [number, number, number];
  scale?: number;
  potColor?: string;
}) {
  const clusters: Array<{ pos: [number, number, number]; r: number; color: string }> = [
    { pos: [0, 1.98, 0], r: 0.44, color: '#3f7d58' },
    { pos: [-0.28, 1.72, 0.18], r: 0.34, color: '#4f9468' },
    { pos: [0.3, 1.76, -0.14], r: 0.36, color: '#366f4d' },
    { pos: [0.14, 1.54, 0.28], r: 0.3, color: '#5da675' },
    { pos: [-0.22, 1.58, -0.24], r: 0.31, color: '#45875f' },
    { pos: [0.05, 2.25, 0.04], r: 0.28, color: '#68b07f' },
  ];
  return (
    <group position={position} scale={scale}>
      {/* Planter pot + rim */}
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.26, 0.68, 14]} />
        <meshStandardMaterial color={potColor} roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.68, 0]} castShadow>
        <cylinderGeometry args={[0.37, 0.35, 0.08, 14]} />
        <meshStandardMaterial color={potColor} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.71, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 12]} />
        <meshStandardMaterial color="#4a3728" roughness={0.95} />
      </mesh>
      {/* Woody branching trunk */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 1.15, 8]} />
        <meshStandardMaterial color="#6b4b32" roughness={0.88} />
      </mesh>
      <mesh position={[-0.12, 1.48, 0.06]} rotation={[0.2, 0, 0.38]} castShadow>
        <cylinderGeometry args={[0.03, 0.045, 0.45, 6]} />
        <meshStandardMaterial color="#6b4b32" roughness={0.88} />
      </mesh>
      <mesh position={[0.14, 1.52, -0.05]} rotation={[-0.18, 0, -0.4]} castShadow>
        <cylinderGeometry args={[0.03, 0.045, 0.45, 6]} />
        <meshStandardMaterial color="#6b4b32" roughness={0.88} />
      </mesh>
      {/* Sculpted low-poly foliage clusters */}
      {clusters.map((c, idx) => (
        <mesh key={idx} position={c.pos} castShadow receiveShadow>
          <dodecahedronGeometry args={[c.r, 0]} />
          <meshStandardMaterial color={c.color} roughness={0.78} />
        </mesh>
      ))}
    </group>
  );
}

/** Modern architectural wooden trough planter box filled with lush bushes */
function PlanterDividerBox({
  position,
  rotationY = 0,
  length = 2.0,
}: {
  position: [number, number, number];
  rotationY?: number;
  length?: number;
}) {
  const bushCount = Math.max(3, Math.round(length * 2.1));
  const foliagePalette = ['#3f7d58', '#52996d', '#63ab81', '#488a62', '#6fb3a6'];
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm oak trough cabinet */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.6, 0.56]} />
        <meshStandardMaterial color="#9c7248" roughness={0.74} />
      </mesh>
      {/* Dark soil bed */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[length - 0.14, 0.04, 0.42]} />
        <meshStandardMaterial color="#423226" roughness={0.95} />
      </mesh>
      {/* Lush foliage shrubs & vertical blades */}
      {Array.from({ length: bushCount }).map((_, idx) => {
        const t = bushCount === 1 ? 0 : idx / (bushCount - 1) - 0.5;
        const x = t * (length - 0.52);
        const r = 0.24 + ((idx * 7) % 3) * 0.045;
        const y = 0.78 + (idx % 2) * 0.08;
        const z = idx % 2 === 0 ? 0.05 : -0.05;
        return (
          <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
            <dodecahedronGeometry args={[r, 0]} />
            <meshStandardMaterial
              color={foliagePalette[idx % foliagePalette.length]}
              roughness={0.78}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/** Floating wooden wall shelf with ceramic mini-pots and cascading trailing ivy */
function HangingIvyShelf({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Oak wall shelf */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.45, 0.08, 0.3]} />
        <meshStandardMaterial color="#8f6640" roughness={0.7} />
      </mesh>
      {/* Left mini ceramic pot + trailing ivy vine */}
      <group position={[-0.42, 0.14, 0.02]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.1, 0.2, 10]} />
          <meshStandardMaterial color="#ebe4d3" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow>
          <dodecahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#4f9468" roughness={0.78} />
        </mesh>
        {/* Cascading ivy cubes */}
        {[
          [-0.08, -0.02, 0.13],
          [-0.1, -0.18, 0.14],
          [-0.06, -0.34, 0.13],
          [0.06, -0.12, 0.14],
          [0.08, -0.28, 0.13],
        ].map(([vx, vy, vz], i) => (
          <mesh key={i} position={[vx, vy, vz]} castShadow>
            <boxGeometry args={[0.09, 0.11, 0.07]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#5da675' : '#3f7d58'} roughness={0.8} />
          </mesh>
        ))}
      </group>
      {/* Right terracotta mini pot + succulent */}
      <group position={[0.42, 0.14, 0.02]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.1, 0.2, 10]} />
          <meshStandardMaterial color="#c97a58" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.15, 0]} castShadow>
          <dodecahedronGeometry args={[0.15, 0]} />
          <meshStandardMaterial color="#6fb3a6" roughness={0.75} />
        </mesh>
        {[
          [0.07, -0.05, 0.13],
          [0.09, -0.22, 0.14],
          [-0.05, -0.14, 0.13],
        ].map(([vx, vy, vz], i) => (
          <mesh key={i} position={[vx, vy, vz]} castShadow>
            <boxGeometry args={[0.08, 0.1, 0.07]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#5da698' : '#4a8f82'} roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function SprintPinboard({
  position,
  onClickBoard,
}: {
  position: [number, number, number];
  onClickBoard?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const frameMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  useFrame(({ clock }, rawDelta) => {
    if (!groupRef.current) return;
    const delta = Math.min(rawDelta, 0.05);
    if (frameMatRef.current) {
      // Soft blink while hovered so the board reads as clickable.
      frameMatRef.current.emissiveIntensity = hovered
        ? 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 9))
        : 0;
    }
    const targetScale = hovered ? 1.045 : 1;
    const next = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, Math.min(1, delta * 12));
    groupRef.current.scale.set(next, next, 1);
  });

  const notes: Array<{ x: number; y: number; color: string }> = [
    { x: -0.95, y: 0.25, color: '#fde047' },
    { x: -0.5, y: 0.28, color: '#fdba74' },
    { x: -0.05, y: 0.22, color: '#5eead4' },
    { x: 0.42, y: 0.26, color: '#93c5fd' },
    { x: 0.9, y: 0.24, color: '#fde047' },
    { x: -0.82, y: -0.2, color: '#f9a8d4' },
    { x: -0.28, y: -0.22, color: '#fde047' },
    { x: 0.25, y: -0.18, color: '#fdba74' },
    { x: 0.78, y: -0.22, color: '#86efac' },
  ];
  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClickBoard?.();
      }}
    >
      {/* Wood frame */}
      <mesh castShadow>
        <boxGeometry args={[2.7, 1.35, 0.08]} />
        <meshStandardMaterial
          ref={frameMatRef}
          color={hovered ? '#a87447' : '#8c623d'}
          emissive="#d97757"
          emissiveIntensity={0}
          roughness={0.65}
        />
      </mesh>
      {/* Cork board */}
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[2.48, 1.14]} />
        <meshStandardMaterial
          color={hovered ? '#d4b084' : '#c9a57b'}
          roughness={0.9}
        />
      </mesh>
      {/* Colorful sprint sticky notes */}
      {notes.map((n, i) => (
        <mesh key={i} position={[n.x, n.y, 0.055]}>
          <planeGeometry args={[0.32, 0.28]} />
          <meshStandardMaterial color={n.color} roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

function BookshelfCredenza({ position }: { position: [number, number, number] }) {
  const bookColors = ['#d97757', '#3b82f6', '#14b8a6', '#eab308', '#6366f1', '#ec4899', '#64748b'];
  return (
    <group position={position}>
      {/* Main wooden bookcase cabinet */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.7, 1.12, 0.62]} />
        <meshStandardMaterial color="#9e734b" roughness={0.72} />
      </mesh>
      {/* Recessed dark shelf bays */}
      <mesh position={[0, 0.76, 0.04]}>
        <boxGeometry args={[2.46, 0.34, 0.58]} />
        <meshStandardMaterial color="#6e4d30" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.34, 0.04]}>
        <boxGeometry args={[2.46, 0.34, 0.58]} />
        <meshStandardMaterial color="#6e4d30" roughness={0.85} />
      </mesh>
      {/* Colorful books standing neatly on upper shelf */}
      {bookColors.map((c, i) => (
        <mesh key={i} position={[-0.95 + i * 0.16, 0.74, 0.18]} castShadow>
          <boxGeometry args={[0.11, 0.26 + (i % 3) * 0.03, 0.24]} />
          <meshStandardMaterial color={c} roughness={0.7} />
        </mesh>
      ))}
      {/* Little desktop planter + binder stack on top of credenza */}
      <mesh position={[0.85, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.11, 0.24, 10]} />
        <meshStandardMaterial color="#e5ddd0" roughness={0.75} />
      </mesh>
      <mesh position={[0.85, 1.44, 0]} castShadow>
        <dodecahedronGeometry args={[0.18, 0]} />
        <meshStandardMaterial color="#5ea496" roughness={0.75} />
      </mesh>
      <mesh position={[-0.8, 1.18, 0]} castShadow>
        <boxGeometry args={[0.55, 0.12, 0.36]} />
        <meshStandardMaterial color="#3b82f6" roughness={0.7} />
      </mesh>
      <mesh position={[-0.78, 1.28, -0.02]} castShadow>
        <boxGeometry args={[0.48, 0.08, 0.32]} />
        <meshStandardMaterial color="#f5f3ee" roughness={0.75} />
      </mesh>
    </group>
  );
}

function WaterCooler({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Dispenser body */}
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.54, 1.04, 0.54]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.55} />
      </mesh>
      {/* Tap recess */}
      <mesh position={[0, 0.76, 0.26]}>
        <boxGeometry args={[0.3, 0.24, 0.06]} />
        <meshStandardMaterial color="#3f4654" roughness={0.5} />
      </mesh>
      {/* Translucent blue water jug */}
      <mesh position={[0, 1.34, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.56, 14]} />
        <meshPhysicalMaterial
          color="#7dd3fc"
          transparent
          opacity={0.72}
          roughness={0.18}
        />
      </mesh>
    </group>
  );
}

function WallSconce({
  position,
  rotationY = 0,
  on,
  color,
  intensity,
  castLight = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  on: boolean;
  color: string;
  intensity: number;
  castLight?: boolean;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Wall backplate */}
      <mesh>
        <boxGeometry args={[0.14, 0.34, 0.05]} />
        <meshStandardMaterial color="#272a30" roughness={0.45} metalness={0.4} />
      </mesh>
      {/* Frosted warm sconce shade */}
      <mesh position={[0, 0.02, 0.1]}>
        <cylinderGeometry args={[0.09, 0.11, 0.24, 12]} />
        <meshStandardMaterial
          color={on ? color : '#d4d4d8'}
          emissive={on ? color : '#000000'}
          emissiveIntensity={on ? Math.min(2.2, 0.4 + intensity * 0.9) : 0}
          roughness={0.6}
        />
      </mesh>
      {on && castLight && intensity > 0.05 && (
        <pointLight
          position={[0, 0.05, 0.55]}
          color={color}
          intensity={intensity * 4.5}
          distance={12}
          decay={1.8}
        />
      )}
    </group>
  );
}

function FloorLamp({
  position,
  sconcesOn,
  sconceColor,
  sconceIntensity,
}: {
  position: [number, number, number];
  sconcesOn: boolean;
  sconceColor: string;
  sconceIntensity: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.26, 0.08, 14]} />
        <meshStandardMaterial color="#2f333c" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 2.0, 8]} />
        <meshStandardMaterial color="#3f4450" roughness={0.45} metalness={0.4} />
      </mesh>
      {/* Warm cream lampshade */}
      <mesh position={[0, 2.02, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.34, 0.42, 16]} />
        <meshStandardMaterial
          color="#f7efe1"
          emissive={sconcesOn ? sconceColor : '#fde68a'}
          emissiveIntensity={sconcesOn ? Math.min(1.6, 0.25 + sconceIntensity * 0.7) : 0.12}
          roughness={0.8}
        />
      </mesh>
      {sconcesOn && sconceIntensity > 0.1 && (
        <pointLight
          position={[0, 1.9, 0]}
          color={sconceColor}
          intensity={sconceIntensity * 5.2}
          distance={11}
          decay={1.8}
        />
      )}
    </group>
  );
}

function WallClock({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.08, 24]} />
        <meshStandardMaterial color="#272a30" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <circleGeometry args={[0.36, 24]} />
        <meshStandardMaterial color="#f8f7f3" roughness={0.85} />
      </mesh>
      {/* Clock hands */}
      <mesh position={[0, 0.09, 0.06]}>
        <boxGeometry args={[0.03, 0.2, 0.01]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
      <mesh position={[0.09, 0, 0.06]} rotation={[0, 0, -Math.PI / 2]}>
        <boxGeometry args={[0.025, 0.16, 0.01]} />
        <meshStandardMaterial color="#e07a5f" />
      </mesh>
    </group>
  );
}

function LoungeSofa({
  position,
  rotationY = 0,
  color = '#7d6cb3',
  width = 2.6,
}: {
  position: [number, number, number];
  rotationY?: number;
  color?: string;
  width?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.36, 1.05]} />
        <meshStandardMaterial color={color} roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.72, -0.38]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.54, 0.28]} />
        <meshStandardMaterial color={color} roughness={0.88} />
      </mesh>
      {[-width / 2 + 0.14, width / 2 - 0.14].map((ax) => (
        <mesh key={ax} position={[ax, 0.54, 0.04]} castShadow>
          <boxGeometry args={[0.26, 0.44, 0.98]} />
          <meshStandardMaterial color={color} roughness={0.86} />
        </mesh>
      ))}
    </group>
  );
}

function CoffeeBar({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.92, 0.7]} />
        <meshStandardMaterial color="#8f6640" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.94, 0]} castShadow>
        <boxGeometry args={[1.68, 0.06, 0.76]} />
        <meshStandardMaterial color="#d8cfc0" roughness={0.6} />
      </mesh>
      <mesh position={[-0.35, 1.18, -0.05]} castShadow>
        <boxGeometry args={[0.45, 0.42, 0.36]} />
        <meshStandardMaterial color="#2c3038" roughness={0.45} metalness={0.35} />
      </mesh>
      {[0.25, 0.48].map((mx, i) => (
        <mesh key={i} position={[mx, 1.04, 0.06]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.14, 10]} />
          <meshStandardMaterial color={i === 0 ? '#f4f4f5' : '#e07a5f'} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function EntranceVestibule({
  wallColor,
  trimColor,
  doorOpenUntil,
}: {
  wallColor: string;
  trimColor: string;
  doorOpenUntil: number;
}) {
  const doorPivotRef = useRef<THREE.Group>(null);
  const currentAngle = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const shouldOpen = Date.now() < doorOpenUntil;
    const targetAngle = shouldOpen ? 1.42 : 0; // swings briskly inward (~81°) when a new agent enters
    const speed = shouldOpen ? 9 : 4.2;
    currentAngle.current += (targetAngle - currentAngle.current) * Math.min(1, delta * speed);
    if (doorPivotRef.current) {
      doorPivotRef.current.rotation.y = currentAngle.current;
    }
  });

  // Partition spans x = -11.0 .. -5.2 at z = 9.6; doorway opening at x = -8.42 .. -6.98 (width 1.44, height 2.02)
  return (
    <group>
      {/* Left solid wall segment: x = -11.0 .. -8.42 (len 2.58, center -9.71) */}
      <group position={[-9.71, 1.25, 9.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.58, 2.5, 0.28]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.29, 0]}>
          <boxGeometry args={[2.6, 0.08, 0.3]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Right solid wall segment: x = -6.98 .. -5.2 (len 1.78, center -6.09) */}
      <group position={[-6.09, 1.25, 9.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.78, 2.5, 0.28]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.29, 0]}>
          <boxGeometry args={[1.8, 0.08, 0.3]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Doorway header transom above door (x = -7.7, y = 2.02 .. 2.5) */}
      <group position={[-7.7, 2.26, 9.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.46, 0.48, 0.28]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.28, 0]}>
          <boxGeometry args={[1.48, 0.08, 0.3]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Door jamb frame */}
      <mesh position={[-8.44, 1.01, 9.6]}>
        <boxGeometry args={[0.06, 2.02, 0.3]} />
        <meshStandardMaterial color="#3c332c" roughness={0.65} />
      </mesh>
      <mesh position={[-6.96, 1.01, 9.6]}>
        <boxGeometry args={[0.06, 2.02, 0.3]} />
        <meshStandardMaterial color="#3c332c" roughness={0.65} />
      </mesh>

      {/* Hinged Swinging Wooden Office Door (pivots on left jamb x = -8.42) */}
      <group ref={doorPivotRef} position={[-8.42, 0, 9.6]}>
        <mesh position={[0.72, 1.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.42, 2.0, 0.09]} />
          <meshStandardMaterial color="#8c623d" roughness={0.62} />
        </mesh>
        {/* Frosted glass office door window insert */}
        <mesh position={[0.72, 1.38, 0]}>
          <boxGeometry args={[0.82, 0.72, 0.1]} />
          <meshPhysicalMaterial color="#dbeafe" transparent opacity={0.42} roughness={0.18} />
        </mesh>
        {/* Chrome door handles (both sides) */}
        <mesh position={[1.24, 0.96, 0.07]}>
          <boxGeometry args={[0.16, 0.04, 0.05]} />
          <meshStandardMaterial color="#e4e4e7" metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={[1.24, 0.96, -0.07]}>
          <boxGeometry args={[0.16, 0.04, 0.05]} />
          <meshStandardMaterial color="#e4e4e7" metalness={0.65} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}

export const StudioEnvironment: React.FC<{
  meeting: MeetingSession | null;
  theme: RoomThemeConfig;
  doorOpenUntil?: number;
  taskCount?: number;
  reviewCount?: number;
  onOpenTasks?: () => void;
}> = ({ meeting, theme, doorOpenUntil = 0, onOpenTasks }) => {
  const floorW = 25.8;
  const floorD = 21.8;
  const floorCenterX = 1.8;
  const floorCenterZ = 1.1;
  const wallH = 3.2;
  const wallThick = 0.32;

  const wallMain = theme.wallColor;
  const wallLeft = shadeHex(theme.wallColor, -0.035);
  const wallWainscot = shadeHex(theme.wallColor, -0.09);
  const trimColor = theme.trimColor;
  const slabColor = shadeHex(theme.trimColor, -0.04);
  const floorMain = theme.floorColor;
  const meetingFloor = shadeHex(theme.floorColor, -0.055);
  const meetingRug = shadeHex(theme.floorColor, -0.11);
  const loungeCarpet = shadeHex(theme.floorColor, -0.045);

  return (
    <group>
      {/* Solid Architectural Diorama Slab Base */}
      <mesh position={[floorCenterX, -0.32, floorCenterZ]} receiveShadow>
        <boxGeometry args={[floorW + 0.6, 0.64, floorD + 0.6]} />
        <meshStandardMaterial color={slabColor} roughness={0.85} />
      </mesh>

      {/* Main Office Floor */}
      <mesh position={[floorCenterX, 0.01, floorCenterZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[floorW, floorD]} />
        <meshStandardMaterial color={floorMain} roughness={0.88} metalness={0.02} />
      </mesh>

      {/* Enclosed Small Meeting Room Floor */}
      <mesh position={[-6.3, 0.02, -5.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.1, 7.9]} />
        <meshStandardMaterial color={meetingFloor} roughness={0.92} />
      </mesh>

      {/* Circular Accent Rug under Meeting Table */}
      <mesh
        position={[MEETING_TABLE_CENTER.x, 0.026, MEETING_TABLE_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[3.15, 36]} />
        <meshStandardMaterial color={meetingRug} roughness={0.94} />
      </mesh>

      {/* Rest Lounge Soft Carpet Floor (Right Wing: x = 7.6 .. 14.3) */}
      <mesh position={[10.95, 0.02, 1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.5, 19.8]} />
        <meshStandardMaterial color={loungeCarpet} roughness={0.93} />
      </mesh>

      {/* Subtle Warm Welcome Runner Rug by Entrance Door */}
      <mesh position={[-7.6, 0.02, 8.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.4, 1.4]} />
        <meshStandardMaterial color="#c99b70" roughness={0.94} />
      </mesh>

      {/* Back-Right Exterior Wall (along z = -9.8) with Architectural Wainscot & Top Trim */}
      <group position={[floorCenterX, wallH / 2, -9.8]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[floorW + wallThick, wallH, wallThick]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        {/* Subtle lower wainscot trim */}
        <mesh position={[0, -wallH / 2 + 0.14, wallThick / 2 + 0.015]} receiveShadow>
          <boxGeometry args={[floorW, 0.28, 0.03]} />
          <meshStandardMaterial color={wallWainscot} roughness={0.82} />
        </mesh>
        {/* Subtle warm LED cove accent strip under top cap */}
        {theme.wallSconcesOn && (
          <mesh position={[0, wallH / 2 - 0.08, wallThick / 2 + 0.015]}>
            <boxGeometry args={[floorW - 0.4, 0.05, 0.02]} />
            <meshStandardMaterial
              color={theme.sconceColor}
              emissive={theme.sconceColor}
              emissiveIntensity={Math.min(1.8, 0.25 + theme.sconceIntensity * 0.85)}
            />
          </mesh>
        )}
        <mesh position={[0, wallH / 2 + 0.04, 0]}>
          <boxGeometry args={[floorW + wallThick + 0.02, 0.08, wallThick + 0.02]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Back-Left Exterior Wall (along x = -11.1) with Architectural Wainscot & Top Trim */}
      <group position={[-11.1, wallH / 2, floorCenterZ]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[wallThick, wallH, floorD]} />
          <meshStandardMaterial color={wallLeft} roughness={0.85} />
        </mesh>
        <mesh position={[wallThick / 2 + 0.015, -wallH / 2 + 0.14, 0]} receiveShadow>
          <boxGeometry args={[0.03, 0.28, floorD - 0.3]} />
          <meshStandardMaterial color={wallWainscot} roughness={0.82} />
        </mesh>
        {theme.wallSconcesOn && (
          <mesh position={[wallThick / 2 + 0.015, wallH / 2 - 0.08, 0]}>
            <boxGeometry args={[0.02, 0.05, floorD - 0.4]} />
            <meshStandardMaterial
              color={theme.sconceColor}
              emissive={theme.sconceColor}
              emissiveIntensity={Math.min(1.8, 0.25 + theme.sconceIntensity * 0.85)}
            />
          </mesh>
        )}
        <mesh position={[0, wallH / 2 + 0.04, 0]}>
          <boxGeometry args={[wallThick + 0.02, 0.08, floorD + 0.02]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* === ENCLOSED SMALL MEETING ROOM INTERIOR WALLS (x = -1.7, z = -1.6) === */}
      {/* Right Interior Glass Wall of Meeting Room (along x = -1.7, z = -9.6 .. -1.6) */}
      <group position={[-1.7, 0, -5.6]}>
        {/* Lower solid wainscot base */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 0.9, 8.0]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        {/* Architectural glass panel */}
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[0.06, 1.3, 7.8]} />
          <meshPhysicalMaterial color="#d8eef8" transparent opacity={0.28} roughness={0.12} />
        </mesh>
        {/* Top frame & cutaway cap */}
        <mesh position={[0, 2.24, 0]} castShadow>
          <boxGeometry args={[0.22, 0.1, 8.04]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
        {/* Vertical dark aluminum mullions */}
        {[-3.9, -1.3, 1.3, 3.9].map((mz) => (
          <mesh key={mz} position={[0, 1.55, mz]}>
            <boxGeometry args={[0.14, 1.32, 0.09]} />
            <meshStandardMaterial color="#3b414d" roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Front Interior Wall of Meeting Room (along z = -1.6) with open doorway at x = -4.3 .. -2.3 */}
      {/* Left glass-window wall segment: x = -10.95 .. -4.3 (len 6.65, center -7.62) */}
      <group position={[-7.62, 0, -1.6]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.65, 0.9, 0.2]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[6.45, 1.3, 0.06]} />
          <meshPhysicalMaterial color="#d8eef8" transparent opacity={0.28} roughness={0.12} />
        </mesh>
        <mesh position={[0, 2.24, 0]} castShadow>
          <boxGeometry args={[6.68, 0.1, 0.22]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
        {[-3.2, -1.1, 1.1, 3.25].map((mx) => (
          <mesh key={mx} position={[mx, 1.55, 0]}>
            <boxGeometry args={[0.09, 1.32, 0.14]} />
            <meshStandardMaterial color="#3b414d" roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Short right jamb next to Meeting Room doorway: x = -2.3 .. -1.65 */}
      <group position={[-1.98, 1.12, -1.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.66, 2.24, 0.2]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.14, 0]}>
          <boxGeometry args={[0.68, 0.08, 0.22]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Small plaque above Meeting Room doorway */}
      <group position={[-3.3, 2.24, -1.6]}>
        <mesh castShadow>
          <boxGeometry args={[2.1, 0.12, 0.2]} />
          <meshStandardMaterial color={trimColor} roughness={0.6} />
        </mesh>
        <Text
          position={[0, 0.22, 0.06]}
          fontSize={0.2}
          color={meeting?.active ? '#0f766e' : '#3f4450'}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          {meeting?.active ? 'MEETING • LIVE' : 'MEETING ROOM'}
        </Text>
      </group>

      {/* === REST LOUNGE INTERIOR PARTITION (at x = 7.45) === */}
      <group position={[7.45, 1.1, -5.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.24, 2.2, 8.0]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.14, 0]}>
          <boxGeometry args={[0.26, 0.08, 8.02]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>
      <group position={[7.45, 1.1, 6.9]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.24, 2.2, 9.0]} />
          <meshStandardMaterial color={wallMain} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.14, 0]}>
          <boxGeometry args={[0.26, 0.08, 9.02]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Cozy Entrance Vestibule Partition with Animated Swinging Office Door */}
      <EntranceVestibule
        wallColor={wallLeft}
        trimColor={trimColor}
        doorOpenUntil={doorOpenUntil}
      />

      {/* === ARCHITECTURAL WALL SCONCES (Custom Light Color & Intensity) === */}
      <WallSconce
        position={[-10.91, 2.25, -3.2]}
        rotationY={Math.PI / 2}
        on={theme.wallSconcesOn}
        color={theme.sconceColor}
        intensity={theme.sconceIntensity}
        castLight
      />
      <WallSconce
        position={[-10.91, 2.25, 3.0]}
        rotationY={Math.PI / 2}
        on={theme.wallSconcesOn}
        color={theme.sconceColor}
        intensity={theme.sconceIntensity}
        castLight
      />
      <WallSconce
        position={[1.75, 2.35, -9.62]}
        rotationY={0}
        on={theme.wallSconcesOn}
        color={theme.sconceColor}
        intensity={theme.sconceIntensity}
        castLight
      />
      <WallSconce
        position={[8.1, 2.35, -9.62]}
        rotationY={0}
        on={theme.wallSconcesOn}
        color={theme.sconceColor}
        intensity={theme.sconceIntensity}
      />

      {/* === PIXEL-ART MEME & FAMOUS PORTRAIT WALL GALLERY === */}
      {/* 1. Meeting Room Left Wall (default: Einstein) */}
      <PixelWallArt
        artId={theme.gallery.meetingWall}
        position={[-10.9, 1.92, -5.6]}
        rotationY={Math.PI / 2}
        width={1.7}
        height={1.6}
      />

      {/* 2. Back Wall above GM Executive Corner (default: Mona Lisa) */}
      <PixelWallArt
        artId={theme.gallery.gmBackWall}
        position={[0.25, 2.05, -9.6]}
        rotationY={0}
        width={1.55}
        height={1.48}
      />

      {/* 3. Open Office Left Wall — Upper Frame (default: "This Is Fine" Dog Meme) */}
      <PixelWallArt
        artId={theme.gallery.deskWallTop}
        position={[-10.9, 1.92, 0.95]}
        rotationY={Math.PI / 2}
        width={1.68}
        height={1.58}
      />

      {/* 4. Open Office Left Wall — Lower Frame (default: Doge Meme) */}
      <PixelWallArt
        artId={theme.gallery.deskWallBottom}
        position={[-10.9, 1.92, 4.95]}
        rotationY={Math.PI / 2}
        width={1.68}
        height={1.58}
      />

      {/* 5. Rest Lounge Partition Wall (default: Nyan Cat Meme) */}
      <PixelWallArt
        artId={theme.gallery.loungeWall}
        position={[7.62, 1.28, 6.2]}
        rotationY={Math.PI / 2}
        width={1.36}
        height={1.24}
      />

      {/* Wall-Mounted Scrum Topic Whiteboard INSIDE the Small Meeting Room */}
      <group position={[-6.3, 1.9, -9.6]}>
        <mesh castShadow>
          <boxGeometry args={[5.2, 1.65, 0.08]} />
          <meshStandardMaterial color="#343842" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[4.98, 1.44]} />
          <meshStandardMaterial color="#f8f7f3" roughness={0.8} />
        </mesh>
        <Text
          position={[0, 0.42, 0.07]}
          fontSize={0.2}
          color={meeting?.active ? '#0f766e' : '#64748b'}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.06}
        >
          {meeting?.active ? `${meeting.mode.toUpperCase()} • IN SESSION` : 'SCRUM WHITEBOARD'}
        </Text>
        <Text
          position={[0, 0.0, 0.07]}
          fontSize={0.26}
          maxWidth={4.6}
          textAlign="center"
          color="#18181b"
          anchorX="center"
          anchorY="middle"
        >
          {meeting?.active ? meeting.topic : 'Gather active agents for Scrum'}
        </Text>
        <Text
          position={[0, -0.44, 0.07]}
          fontSize={0.16}
          color="#52525b"
          anchorX="center"
          anchorY="middle"
        >
          {meeting?.active
            ? `${meeting.repoName ? `${meeting.repoName} • ` : ''}${meeting.participantIds.length} seated • ${meeting.messages.length} notes`
            : 'Click table or "Meeting" to convene'}
        </Text>
      </group>

      {/* Open Office Back Wall Decor: Clickable Sprint Sticky-Note Pinboard + Bookshelf Credenza + Water Cooler */}
      <SprintPinboard
        position={[4.1, 2.05, -9.6]}
        onClickBoard={onOpenTasks}
      />
      <BookshelfCredenza position={[4.1, 0, -9.15]} />
      <WaterCooler position={[6.55, 0, -9.05]} />

      {/* Rest Lounge Wall Sign & Wall Clock */}
      <group position={[10.5, 2.05, -9.6]}>
        <mesh castShadow>
          <boxGeometry args={[3.6, 0.9, 0.06]} />
          <meshStandardMaterial color={trimColor} roughness={0.5} />
        </mesh>
        <Text
          position={[0, 0.14, 0.05]}
          fontSize={0.25}
          color="#f4f4f5"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          REST LOUNGE
        </Text>
        <Text
          position={[0, -0.2, 0.05]}
          fontSize={0.15}
          color="#a1a1aa"
          anchorX="center"
          anchorY="middle"
        >
          Idle &lt; 4 hours
        </Text>
      </group>
      <WallClock position={[13.2, 2.1, -9.6]} />

      {/* Rest Lounge Furniture (Sofas, Armchair, Coffee Table, Floor Lamp, Coffee Bar) */}
      <LoungeSofa position={[10.6, 0, -6.9]} rotationY={0} color="#68857d" width={2.9} />
      <LoungeSofa position={[12.8, 0, -0.7]} rotationY={-Math.PI / 2} color={theme.sofaColor} width={3.0} />
      <LoungeSofa position={[12.8, 0, 5.1]} rotationY={-Math.PI / 2} color={theme.sofaColor} width={3.0} />
      <LoungeSofa position={[8.9, 0, 5.2]} rotationY={Math.PI / 2} color="#68857d" width={1.3} />
      <FloorLamp
        position={[8.4, 0, 3.6]}
        sconcesOn={theme.wallSconcesOn}
        sconceColor={theme.sconceColor}
        sconceIntensity={theme.sconceIntensity}
      />

      {/* Low Oak Coffee Table in center of Rest Lounge */}
      <group position={[10.4, 0, -0.7]}>
        <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.08, 2.1]} />
          <meshStandardMaterial color="#b28458" roughness={0.68} />
        </mesh>
        {[
          [-0.52, -0.9],
          [0.52, -0.9],
          [-0.52, 0.9],
          [0.52, 0.9],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.18, lz]} castShadow>
            <boxGeometry args={[0.08, 0.36, 0.08]} />
            <meshStandardMaterial color="#7d5837" roughness={0.75} />
          </mesh>
        ))}
        {/* Coffee mugs + small magazine + mini succulent */}
        <mesh position={[0.14, 0.48, -0.35]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.12, 10]} />
          <meshStandardMaterial color="#f4f4f5" roughness={0.5} />
        </mesh>
        <mesh position={[-0.18, 0.48, 0.35]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.12, 10]} />
          <meshStandardMaterial color="#14b8a6" roughness={0.5} />
        </mesh>
        <mesh position={[0.05, 0.435, 0.15]} rotation={[0, 0.22, 0]}>
          <boxGeometry args={[0.42, 0.03, 0.32]} />
          <meshStandardMaterial color="#e07a5f" roughness={0.75} />
        </mesh>
        <group position={[-0.22, 0.5, -0.68]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.1, 0.08, 0.16, 10]} />
            <meshStandardMaterial color="#c97a58" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#4f9468" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* Espresso / Coffee Bar in lower-right Rest Lounge */}
      <CoffeeBar position={[10.6, 0, 9.2]} />

      {/* === LUSH INDOOR GREENERY: FIDDLE-LEAF TREES, PLANTER BOXES, IVY SHELVES & POTTED PLANTS === */}
      {/* Tall Fiddle-Leaf / Monstera Trees */}
      <FiddleLeafTree position={[-10.1, 0, -2.5]} scale={0.96} potColor="#c97a58" />
      <FiddleLeafTree position={[-1.0, 0, -2.35]} scale={0.9} potColor="#dfd4c3" />
      <FiddleLeafTree position={[8.4, 0, -8.5]} scale={1.08} potColor="#c97a58" />
      <FiddleLeafTree position={[13.45, 0, 2.2]} scale={1.0} potColor="#68857d" />
      <FiddleLeafTree position={[-4.85, 0, 8.75]} scale={0.94} potColor="#dfd4c3" />

      {/* Architectural Wooden Planter Divider Boxes */}
      <PlanterDividerBox position={[-7.8, 0, -0.95]} rotationY={0} length={2.2} />
      <PlanterDividerBox position={[6.8, 0, -4.6]} rotationY={Math.PI / 2} length={2.1} />
      <PlanterDividerBox position={[6.8, 0, 5.2]} rotationY={Math.PI / 2} length={2.0} />
      <PlanterDividerBox position={[12.55, 0, 9.2]} rotationY={0} length={1.6} />

      {/* Floating Wall Shelves with Trailing Ivy */}
      <HangingIvyShelf position={[-10.8, 2.55, 2.95]} rotationY={Math.PI / 2} />
      <HangingIvyShelf position={[1.9, 2.65, -9.52]} rotationY={0} />
      <HangingIvyShelf position={[10.5, 2.72, -9.52]} rotationY={0} />

      {/* Ceramic Potted Snake Plants placed naturally in corners & along walls */}
      <PottedPlant position={[-10.0, 0, -8.7]} tall />
      <PottedPlant position={[-2.6, 0, -8.7]} potColor="#c97a58" />
      <PottedPlant position={[2.35, 0, -8.9]} />
      <PottedPlant position={[13.6, 0, -8.6]} tall potColor="#dfd4c3" />
      <PottedPlant position={[13.6, 0, 9.4]} potColor="#c97a58" />
      <PottedPlant position={[-10.0, 0, 7.8]} tall />
      <PottedPlant position={[-10.0, 0, -0.4]} />
      <PottedPlant position={[-10.0, 0, 3.0]} potColor="#c97a58" />
      <PottedPlant position={[-10.0, 0, 6.2]} />
      <PottedPlant position={[-5.0, 0, -1.0]} potColor="#68857d" />
      <PottedPlant position={[8.5, 0, -3.5]} />
      <PottedPlant position={[13.45, 0, -5.2]} tall potColor="#68857d" />
      <PottedPlant position={[8.55, 0, 9.0]} potColor="#c97a58" />
    </group>
  );
};
