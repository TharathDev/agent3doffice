import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import type { AgentSession, MeetingSession } from '../../shared/types';
import { computeAgentPlacements, type Vec3 } from './roomLayout';
import { StudioEnvironment } from './StudioEnvironment';
import { Workstation } from './Workstation';
import { AgentAvatar } from './AgentAvatar';
import { MeetingRoom } from './MeetingRoom';
import { GMCorner } from './GMCorner';
import { CameraRig, type CameraGoal } from './CameraRig';

interface AgentRoomSceneProps {
  agents: AgentSession[];
  meeting: MeetingSession | null;
  selectedAgentId: string | null;
  cameraGoal: CameraGoal | null;
  spinPercent: number;
  zoomStepSignal: { delta: number; seq: number } | null;
  onSelectAgent: (agentId: string | null, pos?: Vec3) => void;
  onOpenMeeting: () => void;
}

export const AgentRoomScene: React.FC<AgentRoomSceneProps> = ({
  agents,
  meeting,
  selectedAgentId,
  cameraGoal,
  spinPercent,
  zoomStepSignal,
  onSelectAgent,
  onOpenMeeting,
}) => {
  const { desks, meetingSeats, placements } = useMemo(
    () => computeAgentPlacements(agents),
    [agents]
  );

  const deskOccupants = useMemo(() => {
    const map = new Map<string, AgentSession>();
    for (const p of placements) {
      if (p.deskSlot) {
        map.set(p.deskSlot.id, p.agent);
      }
    }
    return map;
  }, [placements]);

  return (
    <div className="scene-viewport" aria-label="Interactive 3D Isometric AI Agent Office">
      <Canvas
        shadows
        dpr={[1, 2]}
        // Narrow 28° FOV delivers crisp architectural isometric proportions
        camera={{ position: [21, 19, 22], fov: 28, near: 0.5, far: 140 }}
        onPointerMissed={() => onSelectAgent(null)}
      >
        {/* Clean neutral matte backdrop framing the warm office diorama */}
        <color attach="background" args={['#141518']} />

        {/* Clean warm daylight architectural lighting (zero neon glow) */}
        <ambientLight intensity={0.95} color="#fffcf5" />
        <hemisphereLight args={['#ffffff', '#d6cfc0', 0.55]} />
        <directionalLight
          position={[14, 24, 16]}
          intensity={1.15}
          color="#fffaf0"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
          shadow-bias={-0.0004}
        />

        <StudioEnvironment meeting={meeting} />

        {/* Warm Wooden Desks & Rolling Office Chairs */}
        {desks.map((slot) => {
          const occupant = deskOccupants.get(slot.id);
          return (
            <Workstation
              key={slot.id}
              slot={slot}
              occupant={occupant}
              selected={Boolean(occupant && occupant.id === selectedAgentId)}
              onSelect={(id) => {
                const pl = placements.find((p) => p.agent.id === id);
                onSelectAgent(id, pl?.targetPosition);
              }}
            />
          );
        })}

        {/* Round Wooden Scrum & Meeting Table */}
        <MeetingRoom meeting={meeting} seats={meetingSeats} onClickRoom={onOpenMeeting} />

        {/* GM Executive Corner & Your GM Avatar (walks into Meeting Room when you start a meeting!) */}
        <GMCorner
          meeting={meeting}
          gmMeetingSeat={meetingSeats[0]}
          activeAgentCount={agents.filter((a) => a.zone === 'desk').length}
          onClickGM={onOpenMeeting}
        />

        {/* Blocky Voxel-Style Human Characters */}
        {placements.map((p) => (
          <AgentAvatar
            key={p.agent.id}
            agent={p.agent}
            targetPosition={p.targetPosition}
            targetRotationY={p.targetRotationY}
            selected={p.agent.id === selectedAgentId}
            isSpeaking={Boolean(meeting?.active && meeting.activeSpeakerId === p.agent.id)}
            onSelect={(id) => onSelectAgent(id, p.targetPosition)}
          />
        ))}

        <CameraRig
          goal={cameraGoal}
          spinPercent={spinPercent}
          zoomStepSignal={zoomStepSignal}
        />
      </Canvas>
    </div>
  );
};
