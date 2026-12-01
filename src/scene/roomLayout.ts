import type { AgentProvider, AgentSession } from '../../shared/types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface DeskSlot {
  id: string;
  provider: AgentProvider;
  position: Vec3;
  rotationY: number;
  seatPosition: Vec3;
  decorIndex: number;
}

export interface MeetingSeat {
  index: number;
  position: Vec3;
  rotationY: number;
}

export interface RestSpot {
  index: number;
  position: Vec3;
  rotationY: number;
  seated: boolean;
}

export const PROVIDER_COLORS: Record<
  AgentProvider,
  { primary: string; shirt: string; dark: string; label: string }
> = {
  claude: {
    primary: '#d97757',
    shirt: '#d97757',
    dark: '#241a17',
    label: 'Claude',
  },
  codex: {
    primary: '#3fa896',
    shirt: '#2f9686',
    dark: '#16211f',
    label: 'Codex',
  },
  gemini: {
    primary: '#6b95e8',
    shirt: '#4b79d8',
    dark: '#181e28',
    label: 'Gemini',
  },
};

export const STATUS_COLORS: Record<string, string> = {
  working: '#4ade80',
  waiting: '#fbbf24',
  idle: '#71717a',
  error: '#f87171',
  offline: '#52525b',
};

// Enclosed small Meeting Room sits in upper-left corner: x in [-10.9, -1.7], z in [-9.6, -1.6]
export const MEETING_TABLE_CENTER: Vec3 = { x: -6.3, y: 0, z: -5.6 };
export const MEETING_DOORWAY_OUTSIDE: Vec3 = { x: -3.3, y: 0, z: -0.4 };
export const MEETING_DOORWAY_INSIDE: Vec3 = { x: -3.3, y: 0, z: -2.7 };

// GM Executive Corner right beside the Meeting Room glass wall
export const GM_DESK_POS: Vec3 = { x: 0.4, y: 0, z: -7.15 };
export const GM_SEAT_POS: Vec3 = { x: 0.4, y: 0, z: -8.35 };
export const GM_CORNER_EXIT: Vec3 = { x: 2.2, y: 0, z: -6.6 };

// Rest Lounge sits in right wing: x in [7.6, 14.3], z in [-9.6, 11.4]
export const REST_ROOM_CENTER: Vec3 = { x: 10.8, y: 0, z: 0.5 };
export const REST_DOORWAY_OUTSIDE: Vec3 = { x: 6.2, y: 0, z: 0.4 };
export const REST_DOORWAY_INSIDE: Vec3 = { x: 8.6, y: 0, z: 0.4 };

// Office Entrance Doorway on front-left partition (x = -7.7, z = 9.6)
export const OFFICE_ENTRANCE_OUTSIDE: Vec3 = { x: -7.7, y: 0, z: 11.4 };
export const OFFICE_ENTRANCE_INSIDE: Vec3 = { x: -7.7, y: 0, z: 8.2 };
export const OFFICE_ENTRANCE_HALL: Vec3 = { x: -5.4, y: 0, z: 7.2 };

// Near front corner closest to the user's isometric camera — agents asking questions walk here & face you!
export const ATTENTION_CORNER_CENTER: Vec3 = { x: 4.0, y: 0, z: 9.4 };
export const ATTENTION_CORNER_SPOTS: Array<{ position: Vec3; rotationY: number }> = [
  { position: { x: 4.8, y: 0, z: 9.6 }, rotationY: Math.PI / 4 },
  { position: { x: 2.9, y: 0, z: 9.8 }, rotationY: Math.PI / 4 },
  { position: { x: 5.5, y: 0, z: 7.9 }, rotationY: Math.PI / 4 },
  { position: { x: 1.0, y: 0, z: 9.8 }, rotationY: Math.PI / 4 },
  { position: { x: 3.7, y: 0, z: 8.1 }, rotationY: Math.PI / 4 },
  { position: { x: -0.8, y: 0, z: 9.8 }, rotationY: Math.PI / 4 },
];

// Spacious active PC desk positions — clear of Meeting Room, GM Corner, Rest Lounge, and front Attention Corner
const ACTIVE_DESK_POSITIONS: Array<{ x: number; z: number; rot: number }> = [
  // Open floor rows in front of the Meeting Room
  { x: -6.6, z: 1.5, rot: 0 },
  { x: -2.0, z: 1.5, rot: 0 },
  { x: 2.6, z: 1.5, rot: 0 },
  // Upper-center work zone below GM Corner & beside Meeting Room glass wall
  { x: 1.4, z: -3.5, rot: 0 },
  { x: 5.0, z: -3.5, rot: 0 },
  // Mid-front row
  { x: -6.6, z: 5.2, rot: 0 },
  { x: -2.0, z: 5.2, rot: 0 },
  { x: 2.2, z: 5.2, rot: 0 },
  // Side overflow desks
  { x: 5.5, z: 1.5, rot: 0 },
  { x: 5.5, z: 4.8, rot: 0 },
];

// Cozy Rest Lounge spots on the right wing (inactive < 4h agents relax here)
export const REST_LOUNGE_SPOTS: RestSpot[] = [
  { index: 0, position: { x: 9.8, y: 0, z: -6.4 }, rotationY: 0, seated: true },
  { index: 1, position: { x: 11.4, y: 0, z: -6.4 }, rotationY: 0, seated: true },
  { index: 2, position: { x: 12.3, y: 0, z: -1.6 }, rotationY: -Math.PI / 2, seated: true },
  { index: 3, position: { x: 12.3, y: 0, z: 0.2 }, rotationY: -Math.PI / 2, seated: true },
  { index: 4, position: { x: 12.3, y: 0, z: 4.2 }, rotationY: -Math.PI / 2, seated: true },
  { index: 5, position: { x: 12.3, y: 0, z: 6.0 }, rotationY: -Math.PI / 2, seated: true },
  { index: 6, position: { x: 9.2, y: 0, z: 5.2 }, rotationY: Math.PI / 2.2, seated: true },
  { index: 7, position: { x: 9.4, y: 0, z: -2.6 }, rotationY: Math.PI / 3, seated: false },
  { index: 8, position: { x: 10.6, y: 0, z: 8.0 }, rotationY: Math.PI, seated: false },
  { index: 9, position: { x: 9.2, y: 0, z: 2.4 }, rotationY: Math.PI / 2, seated: false },
];

export function buildMeetingSeats(total = 8): MeetingSeat[] {
  const count = Math.max(7, Math.min(11, total));
  const seats: MeetingSeat[] = [];
  const radius = 2.25;
  for (let i = 0; i < count; i++) {
    // Seat 0 sits at the top of the table (closest to Scrum Whiteboard) — reserved for the GM!
    const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
    const x = MEETING_TABLE_CENTER.x + Math.cos(angle) * radius;
    const z = MEETING_TABLE_CENTER.z + Math.sin(angle) * radius;
    const rotationY = Math.atan2(MEETING_TABLE_CENTER.x - x, MEETING_TABLE_CENTER.z - z);
    seats.push({
      index: i,
      position: { x, y: 0, z },
      rotationY,
    });
  }
  return seats;
}

export interface AgentPlacement {
  agent: AgentSession;
  deskSlot?: DeskSlot;
  meetingSeat?: MeetingSeat;
  restSpot?: RestSpot;
  targetPosition: Vec3;
  targetRotationY: number;
}

function hashAgentId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function computeAgentPlacements(agents: AgentSession[]): {
  desks: DeskSlot[];
  meetingSeats: MeetingSeat[];
  placements: AgentPlacement[];
} {
  // Sort desk agents oldest-first so existing seated agents keep their chairs when a new agent arrives,
  // and each new agent deterministically picks a random-looking FREE chair across the studio floor.
  const deskAgents = agents
    .filter((a) => a.zone === 'desk')
    .sort((a, b) => {
      const ta = a.startedAt ? Date.parse(a.startedAt) || 0 : 0;
      const tb = b.startedAt ? Date.parse(b.startedAt) || 0 : 0;
      if (ta !== tb) return ta - tb;
      return a.id.localeCompare(b.id);
    })
    .slice(0, ACTIVE_DESK_POSITIONS.length);
  const meetingAgents = agents.filter((a) => a.zone === 'meeting');
  const restAgents = agents.filter((a) => a.zone === 'rest');
  const attentionAgents = agents.filter((a) => a.zone === 'attention');

  const deskCount = Math.min(ACTIVE_DESK_POSITIONS.length, Math.max(6, deskAgents.length));
  const deskAssignedAgent = new Map<number, AgentSession>();
  const agentDeskIndex = new Map<string, number>();

  for (const agent of deskAgents) {
    const startIdx = hashAgentId(agent.id) % deskCount;
    let chosen = startIdx;
    for (let step = 0; step < deskCount; step++) {
      const candidate = (startIdx + step) % deskCount;
      if (!deskAssignedAgent.has(candidate)) {
        chosen = candidate;
        break;
      }
    }
    deskAssignedAgent.set(chosen, agent);
    agentDeskIndex.set(agent.id, chosen);
  }

  const desks: DeskSlot[] = [];
  for (let i = 0; i < deskCount; i++) {
    const pos = ACTIVE_DESK_POSITIONS[i];
    const assigned = deskAssignedAgent.get(i);
    desks.push({
      id: `office-desk-${i}`,
      provider: assigned?.provider || (i % 3 === 0 ? 'claude' : i % 3 === 1 ? 'codex' : 'gemini'),
      position: { x: pos.x, y: 0, z: pos.z },
      rotationY: pos.rot,
      seatPosition: { x: pos.x, y: 0, z: pos.z + 1.05 },
      decorIndex: i,
    });
  }

  // Seat 0 is reserved for the GM (You) when convening a meeting; agents take seats 1..N
  const meetingSeats = buildMeetingSeats(Math.max(7, meetingAgents.length + 1));
  const placements: AgentPlacement[] = [];

  deskAgents.forEach((agent) => {
    const idx = agentDeskIndex.get(agent.id) ?? 0;
    const deskSlot = desks[idx];
    placements.push({
      agent,
      deskSlot,
      targetPosition: deskSlot.seatPosition,
      targetRotationY: Math.PI,
    });
  });

  meetingAgents.forEach((agent, idx) => {
    const agentSeatsCount = Math.max(1, meetingSeats.length - 1);
    const seat = meetingSeats[1 + (idx % agentSeatsCount)];
    placements.push({
      agent,
      meetingSeat: seat,
      targetPosition: seat.position,
      targetRotationY: seat.rotationY,
    });
  });

  restAgents.forEach((agent, idx) => {
    const spot = REST_LOUNGE_SPOTS[idx % REST_LOUNGE_SPOTS.length];
    const overflow = Math.floor(idx / REST_LOUNGE_SPOTS.length);
    placements.push({
      agent,
      restSpot: spot,
      targetPosition: {
        x: spot.position.x - overflow * 0.7,
        y: 0,
        z: spot.position.z + overflow * 0.5,
      },
      targetRotationY: spot.rotationY,
    });
  });

  // Agents stuck in ask-question / waiting mode stand in the front near corner facing the user!
  attentionAgents.forEach((agent, idx) => {
    const spot = ATTENTION_CORNER_SPOTS[idx % ATTENTION_CORNER_SPOTS.length];
    const overflow = Math.floor(idx / ATTENTION_CORNER_SPOTS.length);
    placements.push({
      agent,
      targetPosition: {
        x: spot.position.x - overflow * 1.1,
        y: 0,
        z: spot.position.z - overflow * 0.6,
      },
      targetRotationY: spot.rotationY,
    });
  });

  // Visual desk-to-desk handoff: when an agent is actively briefing/handing off to a teammate,
  // walk them over to stand right beside the teammate's desk facing them!
  for (const p of placements) {
    if (!p.agent.handoffTargetId) continue;
    const target = placements.find((other) => other.agent.id === p.agent.handoffTargetId);
    if (!target) continue;
    const standX = target.targetPosition.x + 1.15;
    const standZ = target.targetPosition.z + 0.35;
    p.targetPosition = { x: standX, y: 0, z: standZ };
    p.targetRotationY = Math.atan2(
      target.targetPosition.x - standX,
      target.targetPosition.z - standZ
    );
  }

  return { desks, meetingSeats, placements };
}

export type CameraPreset = 'overview' | 'meeting' | 'desks' | 'rest' | 'attention';

export const ISO_POLAR_ANGLE = Math.PI / 3.15;
export const ISO_BASE_AZIMUTH = Math.PI / 4;

export const CAMERA_PRESETS: Record<
  CameraPreset,
  { target: [number, number, number]; distance: number; azimuth: number }
> = {
  overview: { target: [1.6, 0.4, 0.8], distance: 37, azimuth: ISO_BASE_AZIMUTH },
  meeting: {
    target: [MEETING_TABLE_CENTER.x, 0.4, MEETING_TABLE_CENTER.z],
    distance: 17,
    azimuth: ISO_BASE_AZIMUTH,
  },
  desks: { target: [-0.8, 0.4, 3.0], distance: 23, azimuth: ISO_BASE_AZIMUTH },
  rest: {
    target: [REST_ROOM_CENTER.x, 0.4, REST_ROOM_CENTER.z],
    distance: 20,
    azimuth: ISO_BASE_AZIMUTH,
  },
  attention: {
    target: [ATTENTION_CORNER_CENTER.x, 0.4, ATTENTION_CORNER_CENTER.z],
    distance: 17,
    azimuth: ISO_BASE_AZIMUTH,
  },
};
