import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BatteryFull,
  ChevronUp,
  Loader2,
  Pencil,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { WallpaperId } from '../data/wallpapers';
import {
  DEFAULT_PROFILE_AVATAR_URL,
  DEFAULT_PROFILE_NAME,
  MAX_PROFILE_NAME_LENGTH,
  PROFILE_AVATAR_PRESETS,
  getProfileAvatarPresetCss,
  sanitizeProfileName,
} from '../utils/preferences';
import { DesktopWallpaper } from './DesktopWallpaper';

export type SessionPhase =
  | 'locked'
  | 'signin'
  | 'signing-in'
  | 'unlocking'
  | 'locking'
  | 'unlocked';

export const CURTAIN_DURATION_MS = 450;
export const CURTAIN_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

interface ProfileAvatarProps {
  name: string;
  avatar: string;
  sizeClass?: string;
  textClass?: string;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  name,
  avatar,
  sizeClass = 'h-24 w-24',
  textClass = 'text-2xl',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  const presetCss = getProfileAvatarPresetCss(avatar);
  const isDefaultImage = avatar === DEFAULT_PROFILE_AVATAR_URL;
  const showImage =
    !presetCss && !imgFailed && (isDefaultImage || avatar.startsWith('data:image/'));
  const initials = (name.trim() || DEFAULT_PROFILE_NAME)
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (showImage) {
    return (
      <img
        src={avatar}
        alt={`${name} avatar`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-white/30 object-cover shadow-lg ${
          isDefaultImage ? 'object-[60%_30%]' : 'object-center'
        }`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{
        background: presetCss ?? PROFILE_AVATAR_PRESETS[0].gradientCss,
      }}
      className={`${sizeClass} ${textClass} flex shrink-0 items-center justify-center rounded-full border border-white/30 font-semibold tracking-tight text-white shadow-lg select-none`}
    >
      {initials || 'L'}
    </div>
  );
};

interface WindowsLockScreenProps {
  phase: Exclude<SessionPhase, 'unlocked'>;
  onPhaseChange: (next: SessionPhase) => void;
  wallpaperId: WallpaperId;
  wallpaperBgColor: string;
  customWallpaperUrl?: string;
  isLightWallpaper: boolean;
  profileName: string;
  profileAvatar: string;
  onProfileChange: (next: { name: string; avatar: string }) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPlaySound: (kind: 'click' | 'open' | 'success') => void;
}

const ALLOWED_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_AVATAR_BYTES = 1_500_000;

function formatClock(now: Date): string {
  return now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDate(now: Date): string {
  return now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export const WindowsLockScreen: React.FC<WindowsLockScreenProps> = ({
  phase,
  onPhaseChange,
  wallpaperId,
  wallpaperBgColor,
  customWallpaperUrl,
  isLightWallpaper,
  profileName,
  profileAvatar,
  onProfileChange,
  soundEnabled,
  onToggleSound,
  onPlaySound,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profileName);
  const [draftAvatar, setDraftAvatar] = useState(profileAvatar);
  const [profileError, setProfileError] = useState('');
  const [lockDropSettled, setLockDropSettled] = useState(() => phase !== 'locking');

  const swipeStartYRef = useRef<number | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const signInTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setDraftName(profileName);
    setDraftAvatar(profileAvatar);
  }, [profileName, profileAvatar]);

  useEffect(() => {
    if (phase === 'locked' || phase === 'locking') {
      setEditing(false);
      setProfileError('');
    }
    if (phase !== 'signing-in' && signInTimerRef.current !== null) {
      window.clearTimeout(signInTimerRef.current);
      signInTimerRef.current = null;
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'locking') {
      setLockDropSettled(true);
      return;
    }
    setLockDropSettled(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setLockDropSettled(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      if (signInTimerRef.current !== null) window.clearTimeout(signInTimerRef.current);
    };
  }, []);

  const revealSignIn = () => {
    if (phase !== 'locked') return;
    onPlaySound('click');
    onPhaseChange('signin');
  };

  const triggerSignIn = () => {
    if (phase !== 'signin' || editing) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    onPlaySound('open');
    if (reducedMotion) {
      onPhaseChange('unlocked');
      return;
    }
    if (signInTimerRef.current !== null) window.clearTimeout(signInTimerRef.current);
    onPhaseChange('signing-in');
    signInTimerRef.current = window.setTimeout(() => {
      signInTimerRef.current = null;
      onPhaseChange('unlocking');
    }, 420);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'locked') {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') {
          e.preventDefault();
          revealSignIn();
        }
        return;
      }

      if (phase === 'signin') {
        if (editing && e.key === 'Escape') {
          e.preventDefault();
          setDraftName(profileName);
          setDraftAvatar(profileAvatar);
          setProfileError('');
          setEditing(false);
          return;
        }
        if (!editing && e.key === 'Enter') {
          const target = e.target as HTMLElement | null;
          if (target?.tagName !== 'BUTTON') {
            e.preventDefault();
            triggerSignIn();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) {
      setProfileError('Please enter a display name.');
      return;
    }
    const nextName = sanitizeProfileName(cleaned);
    onProfileChange({ name: nextName, avatar: draftAvatar });
    setProfileError('');
    setEditing(false);
    onPlaySound('success');
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setProfileError('Please choose a PNG, JPG, WebP, or SVG image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError('Avatar image must be smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftAvatar(reader.result);
        setProfileError('');
      }
    };
    reader.onerror = () => setProfileError('Could not read the selected image.');
    reader.readAsDataURL(file);
  };

  const clockLabel = formatClock(now);
  const dateLabel = formatDate(now);
  const isLockedStage = phase === 'locked' || phase === 'locking';
  const isSigningInStage = phase === 'signing-in' || phase === 'unlocking';
  const isMovingCurtain = phase === 'unlocking' || phase === 'locking';
  const curtainTranslateY =
    phase === 'unlocking' || (phase === 'locking' && !lockDropSettled)
      ? '-100%'
      : '0%';
  const curtainTransition =
    phase === 'unlocking' || (phase === 'locking' && lockDropSettled)
      ? `transform ${CURTAIN_DURATION_MS}ms ${CURTAIN_EASING}`
      : 'none';

  const inkPrimary = isLightWallpaper ? 'text-[#161115]' : 'text-white';
  const inkMuted = isLightWallpaper ? 'text-[#374151]' : 'text-white/80';
  const lockScrim = isLightWallpaper
    ? 'bg-gradient-to-b from-white/55 via-transparent to-white/45'
    : 'bg-gradient-to-b from-black/52 via-transparent to-black/50';
  const signInScrim = isLightWallpaper ? 'bg-white/58' : 'bg-black/46';
  const signInButtonClass = isLightWallpaper
    ? 'border-[#161115]/20 bg-[#161115] text-white hover:bg-[#272026] focus-visible:outline-[#161115]'
    : 'border-white/30 bg-[#161115]/72 text-white hover:bg-[#161115]/90 focus-visible:outline-white';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isLockedStage ? 'Windows Lock Screen' : 'Windows Sign-In Screen'}
      data-testid="windows-lock-screen"
      data-session-phase={phase}
      style={{
        backgroundColor: wallpaperBgColor,
        transform: `translate3d(0, ${curtainTranslateY}, 0)`,
        transition: curtainTransition,
      }}
      className={`absolute inset-0 z-[70] flex flex-col overflow-hidden will-change-transform ${
        isMovingCurtain
          ? 'pointer-events-none shadow-[0_24px_48px_rgba(0,0,0,0.42)]'
          : ''
      }`}
    >
      {/* Dedicated crisp, unblurred wallpaper layer (zero desktop bleed-through) */}
      <DesktopWallpaper
        wallpaperId={wallpaperId}
        customWallpaperUrl={customWallpaperUrl}
      />

      {/* Sharp measured contrast scrim — NO blur filter */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-colors duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isLockedStage ? lockScrim : signInScrim
        }`}
      />

      {/* STAGE 1: Lock Screen (top-center Windows 11 clock + date) */}
      <div
        onPointerDown={(e) => {
          if (phase !== 'locked') return;
          swipeStartYRef.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (phase !== 'locked') return;
          const startY = swipeStartYRef.current;
          swipeStartYRef.current = null;
          if (startY !== null && startY - e.clientY > 40) {
            revealSignIn();
          } else {
            revealSignIn();
          }
        }}
        className={`absolute inset-0 flex flex-col items-center justify-between px-6 pt-10 pb-8 transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform sm:pt-12 ${inkPrimary} ${
          isLockedStage
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-full opacity-0'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <time
            dateTime={now.toISOString()}
            className={`font-sans text-[clamp(3.75rem,9vw,5.75rem)] leading-none font-semibold tracking-tight tabular-nums ${
              isLightWallpaper
                ? 'drop-shadow-[0_2px_10px_rgba(255,255,255,0.65)]'
                : 'drop-shadow-[0_4px_20px_rgba(0,0,0,0.68)]'
            }`}
          >
            {clockLabel}
          </time>
          <p
            className={`mt-2 text-base font-medium tracking-tight sm:text-lg ${
              isLightWallpaper
                ? 'text-[#1F2937] drop-shadow-[0_1px_6px_rgba(255,255,255,0.6)]'
                : 'text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.72)]'
            }`}
          >
            {dateLabel}
          </p>
        </div>

        <button
          type="button"
          data-cursor-state="link"
          onClick={(e) => {
            e.stopPropagation();
            revealSignIn();
          }}
          className={`inline-flex flex-col items-center gap-1 rounded-xl px-4 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
            isLightWallpaper
              ? 'text-[#161115]/85 hover:bg-black/8 focus-visible:outline-[#161115]'
              : 'text-white/92 drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)] hover:bg-white/12 focus-visible:outline-white'
          }`}
        >
          <ChevronUp className="h-4 w-4 opacity-85" />
          <span>Click or press any key to unlock</span>
        </button>
      </div>

      {/* STAGE 2: Sign-In Screen (sharp wallpaper behind crisp profile card) */}
      <div
        className={`absolute inset-0 flex items-center justify-center px-4 py-12 transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${inkPrimary} ${
          isLockedStage
            ? 'pointer-events-none translate-y-10 opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="absolute top-6 left-6 hidden text-left sm:block">
          <p className={`font-mono text-lg font-semibold tabular-nums ${inkPrimary}`}>
            {clockLabel}
          </p>
          <p className={`text-xs ${inkMuted}`}>{dateLabel}</p>
        </div>

        <div className="flex w-full max-w-[360px] flex-col items-center text-center">
          <ProfileAvatar
            name={editing ? draftName : profileName}
            avatar={editing ? draftAvatar : profileAvatar}
            sizeClass="h-28 w-28"
            textClass="text-3xl"
          />

          <h1
            className={`mt-5 text-2xl font-semibold tracking-tight ${
              isLightWallpaper
                ? 'text-[#161115]'
                : 'text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]'
            }`}
          >
            {editing ? draftName.trim() || DEFAULT_PROFILE_NAME : profileName}
          </h1>

          {isSigningInStage ? (
            <div
              role="status"
              aria-live="polite"
              className={`mt-5 inline-flex items-center gap-2.5 text-sm font-medium ${inkPrimary}`}
            >
              <Loader2
                className={`h-4 w-4 animate-spin ${
                  isLightWallpaper ? 'text-[#D6336C]' : 'text-[#F9A8D4]'
                }`}
              />
              <span>Welcome</span>
            </div>
          ) : editing ? (
            <form
              onSubmit={handleSaveProfile}
              className="mt-5 w-full rounded-2xl border border-white/15 bg-[#161115]/94 p-4 text-left text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-white">Edit profile</h2>
                <button
                  type="button"
                  data-cursor-state="link"
                  aria-label="Cancel editing profile"
                  onClick={() => {
                    setDraftName(profileName);
                    setDraftAvatar(profileAvatar);
                    setProfileError('');
                    setEditing(false);
                  }}
                  className="rounded-md p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <label
                htmlFor="lock-profile-name"
                className="mt-3 block text-[11px] font-medium text-white/75"
              >
                Display name
              </label>
              <input
                id="lock-profile-name"
                type="text"
                data-cursor-state="text"
                maxLength={MAX_PROFILE_NAME_LENGTH}
                value={draftName}
                onChange={(e) => {
                  setDraftName(e.target.value);
                  if (profileError) setProfileError('');
                }}
                autoFocus
                placeholder="Your name"
                className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#F472B6] focus:outline-none"
              />

              <span className="mt-3.5 block text-[11px] font-medium text-white/75">
                Avatar
              </span>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-cursor-state="link"
                    title="Default artwork"
                    aria-label="Use default avatar image"
                    onClick={() => {
                      setDraftAvatar(DEFAULT_PROFILE_AVATAR_URL);
                      setProfileError('');
                    }}
                    className={`h-8 w-8 overflow-hidden rounded-full border transition-transform ${
                      draftAvatar === DEFAULT_PROFILE_AVATAR_URL
                        ? 'scale-105 border-white ring-2 ring-[#F472B6]'
                        : 'border-white/25 hover:scale-105'
                    }`}
                  >
                    <img
                      src={DEFAULT_PROFILE_AVATAR_URL}
                      alt=""
                      className="h-full w-full object-cover object-[60%_30%]"
                    />
                  </button>
                  {PROFILE_AVATAR_PRESETS.map((preset) => {
                    const active = draftAvatar === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-cursor-state="link"
                        title={preset.label}
                        aria-label={`Use ${preset.label} avatar`}
                        onClick={() => {
                          setDraftAvatar(preset.id);
                          setProfileError('');
                        }}
                        style={{ background: preset.gradientCss }}
                        className={`h-8 w-8 rounded-full border transition-transform ${
                          active
                            ? 'scale-105 border-white ring-2 ring-[#F472B6]'
                            : 'border-white/25 hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                  aria-label="Upload custom profile avatar"
                />
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-white transition-colors hover:bg-white/18"
                >
                  <Upload className="h-3 w-3" />
                  Photo
                </button>
              </div>

              {profileError && (
                <p role="alert" className="mt-2.5 text-[11px] font-medium text-[#FCA5A5]">
                  {profileError}
                </p>
              )}

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => {
                    setDraftName(profileName);
                    setDraftAvatar(profileAvatar);
                    setProfileError('');
                    setEditing(false);
                  }}
                  className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/12"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-cursor-state="link"
                  className="flex-1 rounded-lg bg-[#D6336C] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#BE185D]"
                >
                  Save
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-2.5">
              <button
                type="button"
                data-cursor-state="link"
                onClick={triggerSignIn}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-7 py-2.5 text-sm font-medium whitespace-nowrap shadow-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${signInButtonClass}`}
              >
                <span>Sign in</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className={`flex items-center gap-4 text-xs ${inkMuted}`}>
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => {
                    onPlaySound('click');
                    setDraftName(profileName);
                    setDraftAvatar(profileAvatar);
                    setProfileError('');
                    setEditing(true);
                  }}
                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                    isLightWallpaper ? 'hover:text-[#161115]' : 'hover:text-white'
                  }`}
                >
                  <Pencil className="h-3 w-3" />
                  Edit profile
                </button>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => {
                    onPlaySound('click');
                    onPhaseChange('locked');
                  }}
                  className={`font-medium transition-colors ${
                    isLightWallpaper ? 'hover:text-[#161115]' : 'hover:text-white'
                  }`}
                >
                  Back to lock screen
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-right Windows system icons — zero underlying taskbar overlap */}
      <div
        className={`pointer-events-auto absolute right-6 bottom-5 z-10 flex items-center gap-3 ${
          isLightWallpaper
            ? 'text-[#161115]/85'
            : 'text-white/92 drop-shadow-[0_1px_6px_rgba(0,0,0,0.72)]'
        }`}
      >
        <Wifi className="h-4 w-4" aria-hidden="true" />
        <button
          type="button"
          data-cursor-state="link"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSound();
          }}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          className={`rounded-md p-1 transition-colors ${
            isLightWallpaper ? 'hover:bg-black/10' : 'hover:bg-white/15'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4 opacity-70" />
          )}
        </button>
        <BatteryFull className="h-4 w-4" aria-hidden="true" />
      </div>
    </div>
  );
};
