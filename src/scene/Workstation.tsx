import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { AgentSession } from '../../shared/types';
import { type DeskSlot } from './roomLayout';

interface WorkstationProps {
  slot: DeskSlot;
  occupant?: AgentSession;
  selected?: boolean;
  onSelect?: (agentId: string) => void;
}

export const Workstation: React.FC<WorkstationProps> = ({
  slot,
  occupant,
  selected,
  onSelect,
}) => {
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const isWorking = occupant?.status === 'working' && !occupant.inMeeting;
  const isWaiting = occupant?.status === 'waiting' && !occupant.inMeeting;
  const hasOccupant = Boolean(occupant);

  useFrame(({ clock }) => {
    if (!screenMatRef.current) return;
    const t = clock.getElapsedTime();
    if (isWorking) {
      screenMatRef.current.emissiveIntensity = 0.45 + Math.sin(t * 3.5 + slot.position.x) * 0.14;
    } else if (isWaiting) {
      screenMatRef.current.emissiveIntensity = 0.4 + Math.sin(t * 2.5) * 0.18;
    } else {
      screenMatRef.current.emissiveIntensity = hasOccupant ? 0.12 : 0.02;
    }
  });

  const screenColor = isWaiting
    ? '#fde68a'
    : isWorking
      ? '#bfdbfe'
      : hasOccupant
        ? '#475569'
        : '#334155';

  return (
    <group
      position={[slot.position.x, slot.position.y, slot.position.z]}
      rotation={[0, slot.rotationY, 0]}
      onClick={(e) => {
        if (occupant && onSelect) {
          e.stopPropagation();
          onSelect(occupant.id);
        }
      }}
    >
      {/* Warm Oak Wooden Desk Tabletop (matching reference) */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.15, 0.1, 1.05]} />
        <meshStandardMaterial color={selected ? '#c79667' : '#b28458'} roughness={0.68} />
      </mesh>

      {/* Wooden Desk Side Panels & Modesty Panel */}
      <mesh position={[-0.98, 0.39, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 0.76, 0.96]} />
        <meshStandardMaterial color="#8f6640" roughness={0.72} />
      </mesh>
      <mesh position={[0.98, 0.39, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 0.76, 0.96]} />
        <meshStandardMaterial color="#8f6640" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.48, -0.42]} castShadow>
        <boxGeometry args={[1.88, 0.52, 0.06]} />
        <meshStandardMaterial color="#9a6f47" roughness={0.74} />
      </mesh>

      {/* Small Cylindrical Black Desk Trash Bin beside right leg (like reference) */}
      <mesh position={[1.32, 0.2, 0.22]} castShadow>
        <cylinderGeometry args={[0.14, 0.11, 0.4, 10]} />
        <meshStandardMaterial color="#272a30" roughness={0.7} />
      </mesh>

      {/* Crisp Desktop Monitor */}
      <group position={[0, 1.16, -0.18]}>
        {/* Stand */}
        <mesh position={[0, -0.24, -0.02]}>
          <boxGeometry args={[0.1, 0.22, 0.06]} />
          <meshStandardMaterial color="#525b6e" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.33, 0]}>
          <boxGeometry args={[0.36, 0.03, 0.2]} />
          <meshStandardMaterial color="#525b6e" roughness={0.5} />
        </mesh>
        {/* Monitor Body */}
        <mesh castShadow>
          <boxGeometry args={[0.96, 0.56, 0.06]} />
          <meshStandardMaterial color="#465066" roughness={0.45} />
        </mesh>
        {/* Display Screen */}
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[0.88, 0.48]} />
          <meshStandardMaterial
            ref={screenMatRef}
            color={screenColor}
            emissive={isWaiting ? '#f59e0b' : '#60a5fa'}
            emissiveIntensity={0.12}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Compact Keyboard */}
      <mesh position={[0, 0.84, 0.18]}>
        <boxGeometry args={[0.52, 0.03, 0.18]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.6} />
      </mesh>

      {/* Subtle lived-in desk accessory (coffee mug or mini succulent) */}
      {slot.decorIndex % 2 === 0 ? (
        <mesh position={[0.74, 0.9, 0.12]} castShadow>
          <cylinderGeometry args={[0.065, 0.055, 0.13, 10]} />
          <meshStandardMaterial
            color={slot.decorIndex % 4 === 0 ? '#f4f4f5' : '#e07a5f'}
            roughness={0.5}
          />
        </mesh>
      ) : (
        <group position={[-0.78, 0.84, -0.18]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.065, 0.14, 8]} />
            <meshStandardMaterial color="#dfd4c3" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.19, 0]} castShadow>
            <dodecahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color="#5ea496" roughness={0.75} />
          </mesh>
        </group>
      )}

      {/* Slate-Blue Rolling Office Chair (like reference) */}
      <group position={[0, 0, 1.05]}>
        {/* Seat Cushion */}
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.1, 0.54]} />
          <meshStandardMaterial color="#5c6478" roughness={0.78} />
        </mesh>
        {/* Curved Backrest */}
        <mesh position={[0, 0.82, 0.23]} castShadow>
          <boxGeometry args={[0.54, 0.62, 0.1]} />
          <meshStandardMaterial color="#5c6478" roughness={0.78} />
        </mesh>
        {/* Armrests */}
        {[-0.31, 0.31].map((ax) => (
          <mesh key={ax} position={[ax, 0.62, 0.02]}>
            <boxGeometry args={[0.06, 0.06, 0.42]} />
            <meshStandardMaterial color="#3f4654" roughness={0.6} />
          </mesh>
        ))}
        {/* Stem & Base */}
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.42, 8]} />
          <meshStandardMaterial color="#2f343f" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.28, 0.3, 0.06, 8]} />
          <meshStandardMaterial color="#363c49" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
};
