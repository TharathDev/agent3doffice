export type WallArtId =
  | 'einstein'
  | 'this_is_fine'
  | 'doge'
  | 'mona_lisa'
  | 'steve_jobs'
  | 'nyan_cat'
  | 'bauhaus';

export interface WallGallerySlots {
  meetingWall: WallArtId;
  gmBackWall: WallArtId;
  deskWallTop: WallArtId;
  deskWallBottom: WallArtId;
  loungeWall: WallArtId;
}

export interface RoomThemeConfig {
  presetId: string;
  lightPresetId: string;
  wallColor: string;
  floorColor: string;
  trimColor: string;
  backdropColor: string;
  sofaColor: string;
  ambientIntensity: number;
  sunIntensity: number;
  lightColor: string;
  sunPosition: [number, number, number];
  wallSconcesOn: boolean;
  sconceColor: string;
  sconceIntensity: number;
  gallery: WallGallerySlots;
}

export interface RoomColorPreset {
  id: string;
  label: string;
  wallColor: string;
  floorColor: string;
  trimColor: string;
  backdropColor: string;
  sofaColor: string;
}

export interface LightPreset {
  id: string;
  label: string;
  ambientIntensity: number;
  sunIntensity: number;
  lightColor: string;
  sunPosition: [number, number, number];
  wallSconcesOn: boolean;
  sconceColor: string;
  sconceIntensity: number;
}

export const ROOM_COLOR_PRESETS: RoomColorPreset[] = [
  {
    id: 'daylight-studio',
    label: 'Warm Studio',
    wallColor: '#cfd3da',
    floorColor: '#ebe4d3',
    trimColor: '#2f333c',
    backdropColor: '#141518',
    sofaColor: '#7d6cb3',
  },
  {
    id: 'nordic-sage',
    label: 'Nordic Sage',
    wallColor: '#c4d1c8',
    floorColor: '#e8e4d8',
    trimColor: '#2d3b36',
    backdropColor: '#131816',
    sofaColor: '#5c7c73',
  },
  {
    id: 'terracotta-loft',
    label: 'Warm Loft',
    wallColor: '#dec8b8',
    floorColor: '#ede0ce',
    trimColor: '#3f3028',
    backdropColor: '#191412',
    sofaColor: '#b86b52',
  },
  {
    id: 'kyoto-linen',
    label: 'Kyoto Linen',
    wallColor: '#dad5c5',
    floorColor: '#e7e1cb',
    trimColor: '#46372a',
    backdropColor: '#171512',
    sofaColor: '#6d7f5e',
  },
  {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    wallColor: '#383e4c',
    floorColor: '#4a4e59',
    trimColor: '#1d2028',
    backdropColor: '#0e1015',
    sofaColor: '#5b6794',
  },
  {
    id: 'cobalt-atelier',
    label: 'Cobalt Atelier',
    wallColor: '#313b54',
    floorColor: '#3e4252',
    trimColor: '#191e2e',
    backdropColor: '#0c0f18',
    sofaColor: '#4f7ea8',
  },
];

export const LIGHT_PRESETS: LightPreset[] = [
  {
    id: 'daylight',
    label: 'Daylight',
    ambientIntensity: 0.95,
    sunIntensity: 1.15,
    lightColor: '#fffaf0',
    sunPosition: [14, 24, 16],
    wallSconcesOn: true,
    sconceColor: '#fff3d6',
    sconceIntensity: 0.35,
  },
  {
    id: 'golden-sunset',
    label: 'Golden Hour',
    ambientIntensity: 0.72,
    sunIntensity: 1.35,
    lightColor: '#ffcf96',
    sunPosition: [22, 13, 18],
    wallSconcesOn: true,
    sconceColor: '#ffba73',
    sconceIntensity: 0.85,
  },
  {
    id: 'cozy-night',
    label: 'Cozy Night',
    ambientIntensity: 0.38,
    sunIntensity: 0.45,
    lightColor: '#b9ccff',
    sunPosition: [-12, 18, -10],
    wallSconcesOn: true,
    sconceColor: '#ffd28a',
    sconceIntensity: 1.45,
  },
  {
    id: 'crisp-focus',
    label: 'Crisp Focus',
    ambientIntensity: 1.05,
    sunIntensity: 1.25,
    lightColor: '#eaf3ff',
    sunPosition: [10, 26, 12],
    wallSconcesOn: true,
    sconceColor: '#bfe3ff',
    sconceIntensity: 0.55,
  },
];

export const GALLERY_PACKS: Array<{ id: string; label: string; slots: WallGallerySlots }> = [
  {
    id: 'mix',
    label: 'Memes + Icons',
    slots: {
      meetingWall: 'einstein',
      gmBackWall: 'mona_lisa',
      deskWallTop: 'this_is_fine',
      deskWallBottom: 'doge',
      loungeWall: 'nyan_cat',
    },
  },
  {
    id: 'memes',
    label: 'All Memes',
    slots: {
      meetingWall: 'this_is_fine',
      gmBackWall: 'doge',
      deskWallTop: 'nyan_cat',
      deskWallBottom: 'this_is_fine',
      loungeWall: 'doge',
    },
  },
  {
    id: 'icons',
    label: 'Famous Icons',
    slots: {
      meetingWall: 'einstein',
      gmBackWall: 'steve_jobs',
      deskWallTop: 'mona_lisa',
      deskWallBottom: 'einstein',
      loungeWall: 'steve_jobs',
    },
  },
  {
    id: 'minimal',
    label: 'Clean Studio',
    slots: {
      meetingWall: 'bauhaus',
      gmBackWall: 'steve_jobs',
      deskWallTop: 'bauhaus',
      deskWallBottom: 'einstein',
      loungeWall: 'bauhaus',
    },
  },
];

export const DEFAULT_ROOM_THEME: RoomThemeConfig = {
  presetId: 'daylight-studio',
  lightPresetId: 'daylight',
  ...ROOM_COLOR_PRESETS[0],
  ...LIGHT_PRESETS[0],
  gallery: { ...GALLERY_PACKS[0].slots },
};

const STORAGE_KEY = 'agent-rooms-theme-v1';

export function loadRoomTheme(): RoomThemeConfig {
  if (typeof window === 'undefined') return DEFAULT_ROOM_THEME;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROOM_THEME;
    const parsed = JSON.parse(raw) as Partial<RoomThemeConfig>;
    return {
      ...DEFAULT_ROOM_THEME,
      ...parsed,
      gallery: {
        ...DEFAULT_ROOM_THEME.gallery,
        ...(parsed.gallery || {}),
      },
    };
  } catch {
    return DEFAULT_ROOM_THEME;
  }
}

export function saveRoomTheme(theme: RoomThemeConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // ignore storage errors
  }
}

/**
 * Shift a hex color's lightness slightly (delta in -1..1) so carpets, rugs, and
 * interior wall faces harmonize automatically with any custom wall/floor color.
 */
export function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) + delta * 255);
  const g = clamp(((num >> 8) & 255) + delta * 255);
  const b = clamp((num & 255) + delta * 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
