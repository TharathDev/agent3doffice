import React from 'react';
import type { MeetingSession } from '../../shared/types';
import { MEETING_TABLE_CENTER, type MeetingSeat } from './roomLayout';

interface MeetingRoomProps {
  meeting: MeetingSession | null;
  seats: MeetingSeat[];
  onClickRoom: () => void;
}

export const MeetingRoom: React.FC<MeetingRoomProps> = ({ meeting, seats, onClickRoom }) => {
  const isActive = Boolean(meeting?.active);

  return (
    <group position={[MEETING_TABLE_CENTER.x, 0, MEETING_TABLE_CENTER.z]}>
      {/* Warm Round Wooden Meeting / Scrum Table (exact reference style!) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onClickRoom();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Central Drum Base */}
        <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.56, 0.72, 0.76, 24]} />
          <meshStandardMaterial color="#8f6340" roughness={0.72} />
        </mesh>

        {/* Compact Round Oak Tabletop sized for the cozy small Meeting Room */}
        <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.7, 1.7, 0.12, 36]} />
          <meshStandardMaterial
            color={isActive ? '#d1a474' : '#c4986a'}
            roughness={0.64}
          />
        </mesh>

        {/* Subtle Table Center Speakerphone / Meeting Puck */}
        <mesh position={[0, 0.88, 0]}>
          <cylinderGeometry args={[0.24, 0.28, 0.05, 16]} />
          <meshStandardMaterial color="#272a30" roughness={0.45} />
        </mesh>
        {isActive && (
          <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.14, 0.2, 24]} />
            <meshBasicMaterial color="#14b8a6" />
          </mesh>
        )}
      </group>

      {/* Rolling Office Chairs tucked cleanly around the Round Table */}
      {seats.map((seat) => {
        const localX = seat.position.x - MEETING_TABLE_CENTER.x;
        const localZ = seat.position.z - MEETING_TABLE_CENTER.z;
        return (
          <group
            key={seat.index}
            position={[localX, 0, localZ]}
            rotation={[0, seat.rotationY, 0]}
          >
            {/* Seat */}
            <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.56, 0.09, 0.5]} />
              <meshStandardMaterial color="#5c6478" roughness={0.78} />
            </mesh>
            {/* Backrest (on -z side since chair faces +z towards table center) */}
            <mesh position={[0, 0.8, -0.22]} castShadow>
              <boxGeometry args={[0.5, 0.58, 0.09]} />
              <meshStandardMaterial color="#5c6478" roughness={0.78} />
            </mesh>
            {/* Stem & Wheels */}
            <mesh position={[0, 0.23, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.4, 8]} />
              <meshStandardMaterial color="#2f343f" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <cylinderGeometry args={[0.25, 0.27, 0.06, 8]} />
              <meshStandardMaterial color="#363c49" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
