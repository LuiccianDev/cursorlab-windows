export type WallpaperId =
  | 'cadenas-carmesi'
  | 'violeta'
  | 'bloom-oscuro'
  | 'medianoche'
  | 'claro';

export interface WallpaperAcrylicTheme {
  accent: string;
  accentHover: string;
  accentText: string;
  accentTextLight: string;
  accentSoft: string;
  accentSoftHover: string;
  accentBorder: string;
  accentRing: string;
  surfaceDark: string;
  surfaceElevated: string;
  surfaceLight: string;
  borderDark: string;
  borderLight: string;
  edgeHighlight: string;
  edgeGlow: string;
  inputBg: string;
}

export interface WallpaperDefinition {
  id: WallpaperId;
  name: string;
  description: string;
  isLight: boolean;
  swatchCss: string;
  bgColor: string;
  imageUrl?: string;
  acrylic: WallpaperAcrylicTheme;
}

export const CRIMSON_WALLPAPER_URL =
  '/assets/aistudio/Gemini_Generated_Image_51loz951loz951lo_e5ac6a4c.jpeg';

export const WALLPAPERS: WallpaperDefinition[] = [
  {
    id: 'cadenas-carmesi',
    name: 'Crimson Chains',
    description: 'Featured artwork in obsidian, crimson, and soft rose.',
    isLight: false,
    swatchCss: 'linear-gradient(135deg, #0C090D 0%, #3E1529 52%, #D6336C 100%)',
    bgColor: '#0C090D',
    imageUrl: CRIMSON_WALLPAPER_URL,
    acrylic: {
      accent: '#D6336C',
      accentHover: '#BE185D',
      accentText: '#F9A8D4',
      accentTextLight: '#9D174D',
      accentSoft: 'rgba(214, 51, 108, 0.24)',
      accentSoftHover: 'rgba(214, 51, 108, 0.36)',
      accentBorder: 'rgba(244, 114, 182, 0.52)',
      accentRing: 'rgba(214, 51, 108, 0.88)',
      surfaceDark: 'rgba(20, 13, 18, 0.72)',
      surfaceElevated: 'rgba(24, 16, 22, 0.78)',
      surfaceLight: 'rgba(255, 255, 255, 0.74)',
      borderDark: 'rgba(255, 255, 255, 0.14)',
      borderLight: 'rgba(30, 36, 51, 0.12)',
      edgeHighlight: 'rgba(255, 228, 240, 0.18)',
      edgeGlow: 'rgba(214, 51, 108, 0.2)',
      inputBg: 'rgba(15, 10, 14, 0.62)',
    },
  },
  {
    id: 'violeta',
    name: 'Dusk Violet',
    description: 'Soft high-contrast gradient inspired by the reference video.',
    isLight: false,
    swatchCss: 'linear-gradient(135deg, #2A2246 0%, #43326B 55%, #73487C 100%)',
    bgColor: '#241E3B',
    acrylic: {
      accent: '#8B5CF6',
      accentHover: '#7C3AED',
      accentText: '#C4B5FD',
      accentTextLight: '#5B21B6',
      accentSoft: 'rgba(139, 92, 246, 0.24)',
      accentSoftHover: 'rgba(139, 92, 246, 0.36)',
      accentBorder: 'rgba(196, 181, 253, 0.5)',
      accentRing: 'rgba(139, 92, 246, 0.88)',
      surfaceDark: 'rgba(22, 18, 36, 0.72)',
      surfaceElevated: 'rgba(28, 22, 46, 0.78)',
      surfaceLight: 'rgba(255, 255, 255, 0.74)',
      borderDark: 'rgba(255, 255, 255, 0.14)',
      borderLight: 'rgba(30, 36, 51, 0.12)',
      edgeHighlight: 'rgba(233, 224, 255, 0.18)',
      edgeGlow: 'rgba(139, 92, 246, 0.22)',
      inputBg: 'rgba(16, 13, 28, 0.62)',
    },
  },
  {
    id: 'bloom-oscuro',
    name: 'Dark Bloom',
    description: 'Minimalist dark folds styled after Windows 11.',
    isLight: false,
    swatchCss: 'linear-gradient(135deg, #0D1528 0%, #19315B 55%, #2B579A 100%)',
    bgColor: '#0D1528',
    acrylic: {
      accent: '#3B82F6',
      accentHover: '#2563EB',
      accentText: '#93C5FD',
      accentTextLight: '#1D4ED8',
      accentSoft: 'rgba(59, 130, 246, 0.24)',
      accentSoftHover: 'rgba(59, 130, 246, 0.36)',
      accentBorder: 'rgba(147, 197, 253, 0.5)',
      accentRing: 'rgba(59, 130, 246, 0.88)',
      surfaceDark: 'rgba(11, 18, 34, 0.72)',
      surfaceElevated: 'rgba(15, 24, 44, 0.78)',
      surfaceLight: 'rgba(255, 255, 255, 0.74)',
      borderDark: 'rgba(255, 255, 255, 0.14)',
      borderLight: 'rgba(30, 36, 51, 0.12)',
      edgeHighlight: 'rgba(219, 234, 254, 0.18)',
      edgeGlow: 'rgba(59, 130, 246, 0.22)',
      inputBg: 'rgba(9, 14, 26, 0.62)',
    },
  },
  {
    id: 'medianoche',
    name: 'Midnight Slate',
    description: 'Clean neutral surface ideal for testing with zero clutter.',
    isLight: false,
    swatchCss: 'linear-gradient(135deg, #14161D 0%, #202430 60%, #2E3444 100%)',
    bgColor: '#14161D',
    acrylic: {
      accent: '#6366F1',
      accentHover: '#4F46E5',
      accentText: '#A5B4FC',
      accentTextLight: '#4338CA',
      accentSoft: 'rgba(99, 102, 241, 0.22)',
      accentSoftHover: 'rgba(99, 102, 241, 0.34)',
      accentBorder: 'rgba(165, 180, 252, 0.48)',
      accentRing: 'rgba(99, 102, 241, 0.88)',
      surfaceDark: 'rgba(18, 21, 29, 0.72)',
      surfaceElevated: 'rgba(22, 26, 36, 0.78)',
      surfaceLight: 'rgba(255, 255, 255, 0.74)',
      borderDark: 'rgba(255, 255, 255, 0.14)',
      borderLight: 'rgba(30, 36, 51, 0.12)',
      edgeHighlight: 'rgba(224, 231, 255, 0.16)',
      edgeGlow: 'rgba(99, 102, 241, 0.18)',
      inputBg: 'rgba(13, 15, 22, 0.62)',
    },
  },
  {
    id: 'claro',
    name: 'Minimal Paper',
    description: 'Calm light backdrop to check dark cursor outlines.',
    isLight: true,
    swatchCss: 'linear-gradient(135deg, #E8EEF7 0%, #F3F5FA 55%, #E7E3F5 100%)',
    bgColor: '#EEF1F7',
    acrylic: {
      accent: '#BE185D',
      accentHover: '#9D174D',
      accentText: '#F9A8D4',
      accentTextLight: '#9D174D',
      accentSoft: 'rgba(190, 24, 93, 0.14)',
      accentSoftHover: 'rgba(190, 24, 93, 0.22)',
      accentBorder: 'rgba(190, 24, 93, 0.4)',
      accentRing: 'rgba(190, 24, 93, 0.84)',
      surfaceDark: 'rgba(26, 20, 28, 0.76)',
      surfaceElevated: 'rgba(30, 23, 32, 0.82)',
      surfaceLight: 'rgba(250, 251, 254, 0.76)',
      borderDark: 'rgba(255, 255, 255, 0.14)',
      borderLight: 'rgba(22, 17, 21, 0.11)',
      edgeHighlight: 'rgba(255, 255, 255, 0.76)',
      edgeGlow: 'rgba(190, 24, 93, 0.14)',
      inputBg: 'rgba(16, 12, 18, 0.62)',
    },
  },
];

export const WALLPAPER_MAP: Record<WallpaperId, WallpaperDefinition> =
  WALLPAPERS.reduce(
    (acc, w) => {
      acc[w.id] = w;
      return acc;
    },
    {} as Record<WallpaperId, WallpaperDefinition>,
  );

export function getWallpaperById(id: WallpaperId): WallpaperDefinition {
  return WALLPAPER_MAP[id] ?? WALLPAPERS[0];
}

export function getAcrylicTheme(
  id: WallpaperId,
  hasCustomWallpaper: boolean,
): WallpaperAcrylicTheme {
  if (hasCustomWallpaper) return WALLPAPERS[0].acrylic;
  return getWallpaperById(id).acrylic;
}
