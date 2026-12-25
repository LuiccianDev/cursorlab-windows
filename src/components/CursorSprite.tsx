import React from 'react';
import { CursorStateId, getCursorSpriteUrl, SPRITE_SIZE } from '../data/cursorStates';

export type CursorRenderMode = 'mascot' | 'classic' | 'disabled';

interface CursorSpriteProps {
  state: CursorStateId;
  mode?: Exclude<CursorRenderMode, 'disabled'>;
  size?: number;
  frame?: number;
  showHotspot?: boolean;
  hotspot?: { x: number; y: number };
  customSrc?: string;
  className?: string;
}

function ClassicCursorSvgBody({ state }: { state: CursorStateId }) {
  switch (state) {
    case 'normal':
      return (
        <path
          d="M10 8 L10 42 L18.5 34 L25 48 L31 45 L24.5 31 L36 31 Z"
          fill="#FFFFFF"
          stroke="#111827"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      );
    case 'help':
      return (
        <g>
          <path
            d="M10 8 L10 40 L17.5 32.5 L23 44 L28 41.5 L22.5 30 L33 30 Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <text x="41" y="29" fontSize="22" fontWeight="700" fill="#111827">?</text>
        </g>
      );
    case 'working':
      return (
        <g>
          <path
            d="M10 8 L10 38 L17 31 L22 42 L27 39.5 L22 28.5 L31 28.5 Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="43" cy="20" r="9" fill="none" stroke="#D1D5DB" strokeWidth="3.5" />
          <path d="M43 11 A9 9 0 0 1 52 20" fill="none" stroke="#D6336C" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case 'busy':
      return (
        <g transform="translate(32 32)">
          <circle cx="0" cy="0" r="14" fill="none" stroke="#D1D5DB" strokeWidth="4.5" />
          <path d="M0 -14 A14 14 0 0 1 14 0" fill="none" stroke="#D6336C" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
    case 'precision':
      return (
        <g transform="translate(32 12)">
          <line x1="-18" y1="0" x2="18" y2="0" stroke="#111827" strokeWidth="2.4" />
          <line x1="0" y1="-10" x2="0" y2="26" stroke="#111827" strokeWidth="2.4" />
          <circle cx="0" cy="0" r="3" fill="#FFFFFF" stroke="#111827" strokeWidth="2" />
        </g>
      );
    case 'text':
      return (
        <g transform="translate(14 30)">
          <path d="M-8 -18 H8 M0 -18 V18 M-8 18 H8" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'handwrite':
      return (
        <g transform="translate(12 12) rotate(-40)">
          <polygon points="0,0 5,11 -5,11" fill="#FFFFFF" stroke="#111827" strokeWidth="2" />
          <rect x="-5" y="11" width="10" height="28" fill="#111827" rx="1.5" />
        </g>
      );
    case 'unavailable':
      return (
        <g transform="translate(32 14)">
          <circle cx="0" cy="14" r="14" fill="#FFFFFF" stroke="#DC2626" strokeWidth="4" />
          <line x1="-10" y1="4" x2="10" y2="24" stroke="#DC2626" strokeWidth="4" />
        </g>
      );
    case 'move':
      return (
        <g transform="translate(32 16)">
          <path
            d="M0 -14 L7 -6 H3 V6 H12 V2 L20 9 L12 16 V12 H3 V24 H7 L0 32 L-7 24 H-3 V12 H-12 V16 L-20 9 L-12 2 V6 H-3 V-6 H-7 Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'resize-h':
      return (
        <g transform="translate(32 50)">
          <path
            d="M-24 0 L-12 -9 V-3 H12 V-9 L24 0 L12 9 V3 H-12 V9 Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'resize-diag':
      return (
        <g transform="translate(32 32) rotate(45)">
          <path
            d="M-24 0 L-12 -9 V-3 H12 V-9 L24 0 L12 9 V3 H-12 V9 Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'link':
      return (
        <path
          d="M12 10 C12 7, 17 7, 17 10 V24 H21 V18 C21 15.5, 25.5 15.5, 25.5 18 V24 H29 V20 C29 17.5, 33.5 17.5, 33.5 20 V26 H36 C38 26, 39 28, 39 31 V40 C39 46, 34 50, 27 50 H19 C13 50, 9 45, 7 38 L4 31 C3 28, 7 26, 9 29 L12 34 Z"
          fill="#FFFFFF"
          stroke="#111827"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
  }
}

export const CursorSprite: React.FC<CursorSpriteProps> = ({
  state,
  mode = 'mascot',
  size = 64,
  frame = 0,
  showHotspot = false,
  hotspot,
  customSrc,
  className = '',
}) => {
  if (mode === 'mascot') {
    const src = customSrc || getCursorSpriteUrl(state);
    // Gentle subtle bounce for animated states when frame ticks (respects static resting frame 0)
    const isAnimatedState = state === 'working' || state === 'busy' || state === 'text';
    const animStyle: React.CSSProperties | undefined =
      isAnimatedState && !customSrc && frame % 2 === 1
        ? {
            transform:
              state === 'busy'
                ? 'rotate(-3deg) scale(1.02)'
                : 'translateY(-1.5px)',
          }
        : undefined;

    return (
      <span
        style={{ width: size, height: size }}
        className={`relative inline-block shrink-0 ${className}`}
        aria-hidden="true"
      >
        <img
          src={src}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          style={animStyle}
          className="pointer-events-none h-full w-full select-none object-contain transition-transform duration-150"
        />
        {showHotspot && hotspot && (
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`}
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <circle cx={hotspot.x} cy={hotspot.y} r="6" fill="none" stroke="#D6336C" strokeWidth="1.6" strokeDasharray="2 1.5" />
            <line x1={hotspot.x - 7.5} y1={hotspot.y} x2={hotspot.x + 7.5} y2={hotspot.y} stroke="#D6336C" strokeWidth="1.3" />
            <line x1={hotspot.x} y1={hotspot.y - 7.5} x2={hotspot.x} y2={hotspot.y + 7.5} stroke="#D6336C" strokeWidth="1.3" />
            <circle cx={hotspot.x} cy={hotspot.y} r="2.2" fill="#181016" stroke="#FFFFFF" strokeWidth="1" />
          </svg>
        )}
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ClassicCursorSvgBody state={state} />
      {showHotspot && hotspot && (
        <g>
          <circle cx={hotspot.x} cy={hotspot.y} r="6" fill="none" stroke="#D6336C" strokeWidth="1.6" strokeDasharray="2 1.5" />
          <line x1={hotspot.x - 7.5} y1={hotspot.y} x2={hotspot.x + 7.5} y2={hotspot.y} stroke="#D6336C" strokeWidth="1.3" />
          <line x1={hotspot.x} y1={hotspot.y - 7.5} x2={hotspot.x} y2={hotspot.y + 7.5} stroke="#D6336C" strokeWidth="1.3" />
          <circle cx={hotspot.x} cy={hotspot.y} r="2.2" fill="#181016" stroke="#FFFFFF" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};
