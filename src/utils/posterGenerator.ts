import {
  CURSOR_STATES,
  CursorFormat,
  CursorHotspot,
  CursorStateId,
  SPRITE_SIZE,
  getCursorSpriteUrl,
} from '../data/cursorStates';
import { StateAnimationConfig } from './packStorage';
import { getEffectiveHotspot } from './preferences';

export type PosterTheme = 'light' | 'dark' | 'split';

export interface PosterCardRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  stageX: number;
  stageY: number;
  stageWidth: number;
  stageHeight: number;
}

export interface PosterLayout {
  width: number;
  height: number;
  paddingX: number;
  headerHeight: number;
  footerHeight: number;
  cols: number;
  rows: number;
  cards: PosterCardRect[];
}

export interface PosterThemePalette {
  canvasBg: string;
  cardBg: string;
  cardBorder: string;
  stageBgLight: string;
  stageBgDark: string;
  titleText: string;
  subtitleText: string;
  labelText: string;
  mutedText: string;
  accent: string;
  accentSoftBg: string;
  accentSoftText: string;
  badgeBg: string;
  badgeText: string;
}

export const POSTER_FILENAME = 'preview-poster.png';

export function getPosterThemePalette(theme: PosterTheme): PosterThemePalette {
  if (theme === 'dark') {
    return {
      canvasBg: '#121016',
      cardBg: '#1B1821',
      cardBorder: '#2D2836',
      stageBgLight: '#23202B',
      stageBgDark: '#16141C',
      titleText: '#F8FAFC',
      subtitleText: '#A1A1AA',
      labelText: '#F4F4F5',
      mutedText: '#9CA3AF',
      accent: '#E11D6D',
      accentSoftBg: 'rgba(225, 29, 109, 0.18)',
      accentSoftText: '#F9A8D4',
      badgeBg: '#272330',
      badgeText: '#D4D4D8',
    };
  }
  if (theme === 'split') {
    return {
      canvasBg: '#F6F3F6',
      cardBg: '#FFFFFF',
      cardBorder: '#E4DCE2',
      stageBgLight: '#F8FAFC',
      stageBgDark: '#181A22',
      titleText: '#161115',
      subtitleText: '#52525B',
      labelText: '#161115',
      mutedText: '#6B7280',
      accent: '#D6336C',
      accentSoftBg: '#FDEEF3',
      accentSoftText: '#9D174D',
      badgeBg: '#F3F4F6',
      badgeText: '#374151',
    };
  }
  return {
    canvasBg: '#FAF7F9',
    cardBg: '#FFFFFF',
    cardBorder: '#E8E1E5',
    stageBgLight: '#F7F4F6',
    stageBgDark: '#F7F4F6',
    titleText: '#161115',
    subtitleText: '#52525B',
    labelText: '#161115',
    mutedText: '#6B7280',
    accent: '#D6336C',
    accentSoftBg: '#FDEEF3',
    accentSoftText: '#9D174D',
    badgeBg: '#F3F4F6',
    badgeText: '#374151',
  };
}

export function computePosterLayout(
  width = 1200,
  height = 820,
  cols = 4,
  rows = 3,
): PosterLayout {
  const paddingX = 44;
  const headerHeight = 112;
  const footerHeight = 46;
  const gapX = 20;
  const gapY = 20;

  const usableW = width - paddingX * 2;
  const usableH = height - headerHeight - footerHeight;
  const cardW = Math.floor((usableW - gapX * (cols - 1)) / cols);
  const cardH = Math.floor((usableH - gapY * (rows - 1)) / rows);

  const cards: PosterCardRect[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = paddingX + col * (cardW + gapX);
    const y = headerHeight + row * (cardH + gapY);
    const stageInset = 12;
    const stageHeight = Math.max(84, cardH - 72);
    cards.push({
      index: i,
      x,
      y,
      width: cardW,
      height: cardH,
      stageX: x + stageInset,
      stageY: y + stageInset,
      stageWidth: cardW - stageInset * 2,
      stageHeight,
    });
  }

  return {
    width,
    height,
    paddingX,
    headerHeight,
    footerHeight,
    cols,
    rows,
    cards,
  };
}

export interface RenderPosterOptions {
  packName: string;
  exportSize: number;
  theme: PosterTheme;
  showHotspots: boolean;
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load cursor image: ${src.slice(0, 48)}`));
    img.src = src;
  });
}

export async function renderPackPosterCanvas(
  options: RenderPosterOptions,
): Promise<HTMLCanvasElement> {
  const layout = computePosterLayout();
  const palette = getPosterThemePalette(options.theme);
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  // Background fill
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Subtle top accent line
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, layout.width, 4);

  const aniCount = CURSOR_STATES.filter((st) => {
    const a = options.animations[st.id];
    return Boolean(a && a.enabled && a.frames.length >= 2);
  }).length;
  const customCount = Object.keys(options.customSprites).length;

  // Header typography
  const cleanTitle = options.packName.trim() || 'MyCursorPack';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('CURSORLAB WINDOWS · 12-STATE PACK SHEET', layout.paddingX, 38);

  ctx.fillStyle = palette.titleText;
  ctx.font = '700 30px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(cleanTitle, layout.paddingX, 74);

  ctx.fillStyle = palette.subtitleText;
  ctx.font = '500 13px Inter, system-ui, -apple-system, sans-serif';
  const summaryText = `Export ${options.exportSize}×${options.exportSize} px  ·  ${
    12 - aniCount
  } static .cur  ·  ${aniCount} animated .ani  ·  ${customCount} custom sprites`;
  ctx.fillText(summaryText, layout.paddingX, 96);

  // Right header theme tag
  const themeLabel =
    options.theme === 'split'
      ? 'Split Contrast Check'
      : options.theme === 'dark'
        ? 'Dark Surface Preview'
        : 'Light Surface Preview';
  ctx.font = '600 12px Inter, system-ui, -apple-system, sans-serif';
  const tagW = ctx.measureText(themeLabel).width + 24;
  const tagX = layout.width - layout.paddingX - tagW;
  drawRoundedRect(ctx, tagX, 46, tagW, 28, 8);
  ctx.fillStyle = palette.accentSoftBg;
  ctx.fill();
  ctx.fillStyle = palette.accentSoftText;
  ctx.fillText(themeLabel, tagX + 12, 64);

  // Preload all 12 cursor sprites in parallel
  const loadedImages = await Promise.all(
    CURSOR_STATES.map(async (st) => {
      const anim = options.animations[st.id];
      const isAni = Boolean(anim && anim.enabled && anim.frames.length >= 2);
      const src = isAni
        ? anim!.frames[0]
        : options.customSprites[st.id] || getCursorSpriteUrl(st.id);
      try {
        const img = await loadImage(src);
        return { id: st.id, img, isAni, frameCount: anim?.frames.length ?? 0 };
      } catch {
        return { id: st.id, img: null, isAni, frameCount: anim?.frames.length ?? 0 };
      }
    }),
  );

  // Draw 12 cursor cards
  for (let i = 0; i < CURSOR_STATES.length; i++) {
    const st = CURSOR_STATES[i];
    const card = layout.cards[i];
    const item = loadedImages[i];
    const fmt: CursorFormat = item.isAni ? 'ani' : 'cur';

    // Card frame
    drawRoundedRect(ctx, card.x, card.y, card.width, card.height, 14);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Inner stage
    ctx.save();
    drawRoundedRect(ctx, card.stageX, card.stageY, card.stageWidth, card.stageHeight, 10);
    ctx.clip();

    if (options.theme === 'split') {
      const halfW = Math.floor(card.stageWidth / 2);
      ctx.fillStyle = palette.stageBgLight;
      ctx.fillRect(card.stageX, card.stageY, halfW, card.stageHeight);
      ctx.fillStyle = palette.stageBgDark;
      ctx.fillRect(
        card.stageX + halfW,
        card.stageY,
        card.stageWidth - halfW,
        card.stageHeight,
      );
      // Subtle split divider
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(card.stageX + halfW, card.stageY, 1, card.stageHeight);
    } else {
      ctx.fillStyle = palette.stageBgLight;
      ctx.fillRect(card.stageX, card.stageY, card.stageWidth, card.stageHeight);
    }

    // Subtle dot grid inside stage
    ctx.fillStyle =
      options.theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(22,17,21,0.06)';
    for (let gy = card.stageY + 14; gy < card.stageY + card.stageHeight; gy += 16) {
      for (let gx = card.stageX + 14; gx < card.stageX + card.stageWidth; gx += 16) {
        if (options.theme === 'split' && gx > card.stageX + card.stageWidth / 2) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
        } else if (options.theme === 'split') {
          ctx.fillStyle = 'rgba(22,17,21,0.06)';
        }
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    // Draw sprite centered inside stage
    const drawBox = 76;
    const drawX = Math.round(card.stageX + (card.stageWidth - drawBox) / 2);
    const drawY = Math.round(card.stageY + (card.stageHeight - drawBox) / 2);

    if (item.img) {
      const scale = Math.min(drawBox / item.img.width, drawBox / item.img.height);
      const dw = item.img.width * scale;
      const dh = item.img.height * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        item.img,
        drawX + (drawBox - dw) / 2,
        drawY + (drawBox - dh) / 2,
        dw,
        dh,
      );
    }

    // Optional hotspot crosshair overlay
    if (options.showHotspots) {
      const hs = getEffectiveHotspot(st.id, options.customHotspots);
      const hx = drawX + (hs.x / SPRITE_SIZE) * drawBox;
      const hy = drawY + (hs.y / SPRITE_SIZE) * drawBox;

      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(hx - 7, hy);
      ctx.lineTo(hx + 7, hy);
      ctx.moveTo(hx, hy - 7);
      ctx.lineTo(hx, hy + 7);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(hx, hy, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Card footer labels
    const textY = card.stageY + card.stageHeight + 22;
    ctx.fillStyle = palette.labelText;
    ctx.font = '600 13px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(`${String(st.order).padStart(2, '0')}. ${st.shortLabel}`, card.x + 14, textY);

    ctx.fillStyle = palette.mutedText;
    ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(st.registryKey, card.x + 14, textY + 18);

    // Format tag on bottom right
    const badgeText = fmt === 'ani' ? `.ANI (${item.frameCount}f)` : '.CUR';
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const bW = ctx.measureText(badgeText).width + 14;
    const bX = card.x + card.width - 14 - bW;
    const bY = textY - 11;
    drawRoundedRect(ctx, bX, bY, bW, 20, 6);
    ctx.fillStyle = fmt === 'ani' ? palette.accent : palette.badgeBg;
    ctx.fill();
    ctx.fillStyle = fmt === 'ani' ? '#FFFFFF' : palette.badgeText;
    ctx.fillText(badgeText, bX + 7, bY + 13.5);
  }

  // Footer caption
  ctx.fillStyle = palette.mutedText;
  ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Generated locally in CursorLab Windows · Compatible with Windows 10 & Windows 11 (17-slot scheme)',
    layout.paddingX,
    layout.height - 18,
  );

  return canvas;
}

export async function renderPackPosterDataUrl(
  options: RenderPosterOptions,
): Promise<string> {
  const canvas = await renderPackPosterCanvas(options);
  return canvas.toDataURL('image/png');
}

export async function renderPackPosterPngBytes(
  options: RenderPosterOptions,
): Promise<Uint8Array> {
  const canvas = await renderPackPosterCanvas(options);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('Could not encode preview poster PNG');
  return new Uint8Array(await blob.arrayBuffer());
}
