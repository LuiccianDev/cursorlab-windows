import { WallpaperId, WALLPAPER_MAP } from '../data/wallpapers';
import {
  CURSOR_STATE_MAP,
  CursorHotspot,
  CursorStateId,
  SPRITE_SIZE,
} from '../data/cursorStates';
import { CursorRenderMode } from '../components/CursorSprite';

export type ProfileAvatarPreset = 'preset:rose' | 'preset:slate' | 'preset:sky' | 'preset:amber';

export const PROFILE_AVATAR_PRESETS: {
  id: ProfileAvatarPreset;
  label: string;
  gradientCss: string;
}[] = [
  {
    id: 'preset:rose',
    label: 'Rose',
    gradientCss: 'linear-gradient(135deg, #D6336C 0%, #831843 100%)',
  },
  {
    id: 'preset:slate',
    label: 'Slate',
    gradientCss: 'linear-gradient(135deg, #334155 0%, #0F172A 100%)',
  },
  {
    id: 'preset:sky',
    label: 'Sky',
    gradientCss: 'linear-gradient(135deg, #0284C7 0%, #1E3A8A 100%)',
  },
  {
    id: 'preset:amber',
    label: 'Amber',
    gradientCss: 'linear-gradient(135deg, #D97706 0%, #78350F 100%)',
  },
];

export const DEFAULT_PROFILE_NAME = 'Luiccian';
export const DEFAULT_PROFILE_AVATAR_URL = '/assets/aistudio/wallapper_6e7eae37.jpg';
export const DEFAULT_PROFILE_AVATAR: string = DEFAULT_PROFILE_AVATAR_URL;
export const MAX_PROFILE_NAME_LENGTH = 32;
export const MAX_PROFILE_AVATAR_URL_LEN = 2_100_000;

const VALID_AVATAR_PRESETS: ReadonlySet<string> = new Set(
  PROFILE_AVATAR_PRESETS.map((p) => p.id),
);

export interface CursorPreferences {
  wallpaperId: WallpaperId;
  renderMode: CursorRenderMode;
  cursorScale: number;
  frameMs: number;
  showHotspot: boolean;
  widgetCollapsed: boolean;
  soundEnabled: boolean;
  profileName: string;
  profileAvatar: string;
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  customWallpaperDataUrl?: string;
}

export const DEFAULT_PREFERENCES: CursorPreferences = {
  wallpaperId: 'cadenas-carmesi',
  renderMode: 'mascot',
  cursorScale: 72,
  frameMs: 200,
  showHotspot: true,
  widgetCollapsed: false,
  soundEnabled: true,
  profileName: DEFAULT_PROFILE_NAME,
  profileAvatar: DEFAULT_PROFILE_AVATAR,
  customSprites: {},
  customHotspots: {},
};

export const PREFERENCES_STORAGE_KEY = 'cursorlab-windows-prefs-v3';

const VALID_MODES: ReadonlySet<string> = new Set([
  'mascot',
  'classic',
  'disabled',
]);

function isSafeImageDataUrl(val: unknown, maxLen = 2_500_000): val is string {
  if (typeof val !== 'string') return false;
  return /^data:image\/(png|jpeg|webp|gif|svg\+xml);/i.test(val) && val.length <= maxLen;
}

export function sanitizeProfileName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PROFILE_NAME;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed.slice(0, MAX_PROFILE_NAME_LENGTH) : DEFAULT_PROFILE_NAME;
}

export function sanitizeProfileAvatar(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PROFILE_AVATAR;
  if (raw === DEFAULT_PROFILE_AVATAR_URL) return raw;
  if (VALID_AVATAR_PRESETS.has(raw)) return raw;
  if (isSafeImageDataUrl(raw, MAX_PROFILE_AVATAR_URL_LEN)) return raw;
  return DEFAULT_PROFILE_AVATAR;
}

export function getProfileAvatarPresetCss(avatar: string): string | null {
  const preset = PROFILE_AVATAR_PRESETS.find((p) => p.id === avatar);
  return preset ? preset.gradientCss : null;
}

function clampHotspotCoord(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(0, Math.min(SPRITE_SIZE - 1, Math.round(val)));
}

export function getEffectiveHotspot(
  stateId: CursorStateId,
  customHotspots?: Partial<Record<CursorStateId, CursorHotspot>>,
): CursorHotspot {
  const custom = customHotspots?.[stateId];
  if (custom) return custom;
  return CURSOR_STATE_MAP[stateId].hotspot;
}

export function parsePreferences(raw: string | null): CursorPreferences {
  if (!raw) return { ...DEFAULT_PREFERENCES, customSprites: {}, customHotspots: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<CursorPreferences>;
    const wallpaperId: WallpaperId =
      parsed.wallpaperId && parsed.wallpaperId in WALLPAPER_MAP
        ? parsed.wallpaperId
        : DEFAULT_PREFERENCES.wallpaperId;
    const renderMode: CursorRenderMode =
      parsed.renderMode && VALID_MODES.has(parsed.renderMode)
        ? parsed.renderMode
        : DEFAULT_PREFERENCES.renderMode;
    const cursorScale =
      typeof parsed.cursorScale === 'number' && Number.isFinite(parsed.cursorScale)
        ? Math.max(36, Math.min(96, Math.round(parsed.cursorScale)))
        : DEFAULT_PREFERENCES.cursorScale;
    const frameMs =
      typeof parsed.frameMs === 'number' && Number.isFinite(parsed.frameMs)
        ? Math.max(100, Math.min(450, Math.round(parsed.frameMs)))
        : DEFAULT_PREFERENCES.frameMs;
    const showHotspot =
      typeof parsed.showHotspot === 'boolean'
        ? parsed.showHotspot
        : DEFAULT_PREFERENCES.showHotspot;
    const widgetCollapsed =
      typeof parsed.widgetCollapsed === 'boolean'
        ? parsed.widgetCollapsed
        : DEFAULT_PREFERENCES.widgetCollapsed;
    const soundEnabled =
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : DEFAULT_PREFERENCES.soundEnabled;
    const profileName = sanitizeProfileName(
      parsed.profileName === 'Alex' ? DEFAULT_PROFILE_NAME : parsed.profileName,
    );
    const profileAvatar = sanitizeProfileAvatar(
      parsed.profileAvatar === 'preset:rose' ? DEFAULT_PROFILE_AVATAR_URL : parsed.profileAvatar,
    );

    const customSprites: Partial<Record<CursorStateId, string>> = {};
    if (parsed.customSprites && typeof parsed.customSprites === 'object') {
      for (const [k, v] of Object.entries(parsed.customSprites)) {
        if (k in CURSOR_STATE_MAP && isSafeImageDataUrl(v)) {
          customSprites[k as CursorStateId] = v;
        }
      }
    }

    const customHotspots: Partial<Record<CursorStateId, CursorHotspot>> = {};
    if (parsed.customHotspots && typeof parsed.customHotspots === 'object') {
      for (const [k, v] of Object.entries(parsed.customHotspots)) {
        if (k in CURSOR_STATE_MAP && v && typeof v === 'object') {
          const x = clampHotspotCoord((v as CursorHotspot).x);
          const y = clampHotspotCoord((v as CursorHotspot).y);
          if (x !== null && y !== null) {
            customHotspots[k as CursorStateId] = { x, y };
          }
        }
      }
    }

    const customWallpaperDataUrl = isSafeImageDataUrl(parsed.customWallpaperDataUrl)
      ? parsed.customWallpaperDataUrl
      : undefined;

    return {
      wallpaperId,
      renderMode,
      cursorScale,
      frameMs,
      showHotspot,
      widgetCollapsed,
      soundEnabled,
      profileName,
      profileAvatar,
      customSprites,
      customHotspots,
      customWallpaperDataUrl,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES, customSprites: {}, customHotspots: {} };
  }
}

export function loadPreferences(): CursorPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PREFERENCES, customSprites: {}, customHotspots: {} };
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw && window.innerWidth < 640) {
      return {
        ...DEFAULT_PREFERENCES,
        widgetCollapsed: true,
        customSprites: {},
        customHotspots: {},
      };
    }
    return parsePreferences(raw);
  } catch {
    return { ...DEFAULT_PREFERENCES, customSprites: {}, customHotspots: {} };
  }
}

export function savePreferences(prefs: CursorPreferences): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
