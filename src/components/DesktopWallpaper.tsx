import React from 'react';
import { WallpaperId, getWallpaperById } from '../data/wallpapers';

interface DesktopWallpaperProps {
  wallpaperId: WallpaperId;
  customWallpaperUrl?: string;
}

export const DesktopWallpaper: React.FC<DesktopWallpaperProps> = ({
  wallpaperId,
  customWallpaperUrl,
}) => {
  const activeUrl = customWallpaperUrl || getWallpaperById(wallpaperId).imageUrl;
  if (activeUrl) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={activeUrl}
          alt=""
          className="h-full w-full object-cover object-center"
        />
        {/* Subtle edge vignette so white desktop labels and taskbar stay legible */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(12,9,13,0.46) 0%, rgba(12,9,13,0.06) 24%, rgba(12,9,13,0.04) 78%, rgba(12,9,13,0.28) 100%)',
          }}
        />
      </div>
    );
  }
  if (wallpaperId === 'bloom-oscuro') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bm-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0A1120" />
            <stop offset="55%" stopColor="#12213F" />
            <stop offset="100%" stopColor="#17315A" />
          </linearGradient>
          <radialGradient id="bm-core" cx="52%" cy="54%" r="48%">
            <stop offset="0%" stopColor="#4F8DF5" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#2554A6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0A1120" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#bm-bg)" />
        <ellipse cx="740" cy="480" rx="560" ry="380" fill="url(#bm-core)" />
        <path
          d="M420 560 C520 340, 740 240, 960 320 C1040 460, 920 660, 690 660 C540 660, 460 620, 420 560 Z"
          fill="#2D68C4"
          fillOpacity="0.28"
        />
        <path
          d="M520 520 C600 320, 820 260, 1020 380 C940 540, 760 620, 560 580 Z"
          fill="#6EA2F8"
          fillOpacity="0.18"
        />
        <path
          d="M360 470 C480 300, 720 330, 810 530 C690 640, 490 620, 360 470 Z"
          fill="#1B468E"
          fillOpacity="0.34"
        />
      </svg>
    );
  }

  if (wallpaperId === 'medianoche') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="md-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#12141B" />
            <stop offset="55%" stopColor="#1B1E28" />
            <stop offset="100%" stopColor="#252A38" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#md-bg)" />
        <path d="M0 680 Q460 520 960 620 T1440 540 L1440 900 L0 900 Z" fill="#FFFFFF" fillOpacity="0.03" />
        <path d="M0 780 Q520 650 1080 730 T1440 680 L1440 900 L0 900 Z" fill="#FFFFFF" fillOpacity="0.025" />
      </svg>
    );
  }

  if (wallpaperId === 'claro') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cl-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6ECF6" />
            <stop offset="55%" stopColor="#F4F6FA" />
            <stop offset="100%" stopColor="#E8E3F5" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#cl-bg)" />
        <path d="M-40 680 C340 420, 740 540, 1480 280 L1480 900 L-40 900 Z" fill="#D4DCF0" fillOpacity="0.4" />
        <path d="M220 -60 C540 260, 1020 120, 1480 340 L1480 -60 Z" fill="#DDD6F3" fillOpacity="0.42" />
      </svg>
    );
  }

  // Default: Violeta Atardecer (echoing the reference video aesthetic)
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vp-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#261E41" />
          <stop offset="52%" stopColor="#3B2D5F" />
          <stop offset="100%" stopColor="#58396B" />
        </linearGradient>
        <linearGradient id="vp-ribbon" x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stopColor="#A66EA8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#E59AB2" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#vp-bg)" />
      <path d="M-100 660 Q420 310 920 550 T1580 340 L1580 900 L-100 900 Z" fill="url(#vp-ribbon)" />
      <path d="M260 -60 Q700 260 1320 60 L1480 -40 L1480 300 Q840 480 260 130 Z" fill="#FFFFFF" fillOpacity="0.04" />
      {/* Subtle geometric stars */}
      <path d="M1110 138 L1116 156 L1134 162 L1116 168 L1110 186 L1104 168 L1086 162 L1104 156 Z" fill="#F9D5E2" fillOpacity="0.46" />
      <path d="M1018 242 L1022 254 L1034 258 L1022 262 L1018 274 L1014 262 L1002 258 L1014 254 Z" fill="#F9D5E2" fillOpacity="0.32" />
      <path d="M1236 290 L1239 299 L1248 302 L1239 305 L1236 314 L1233 305 L1224 302 L1233 299 Z" fill="#FFFFFF" fillOpacity="0.25" />
      <circle cx="940" cy="148" r="2.6" fill="#FFFFFF" fillOpacity="0.36" />
      <circle cx="240" cy="610" r="2.8" fill="#F9D5E2" fillOpacity="0.28" />
    </svg>
  );
};
