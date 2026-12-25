export type UiSoundKind =
  | 'click'
  | 'open'
  | 'minimize'
  | 'maximize'
  | 'close'
  | 'blocked'
  | 'success';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // Ignore autoplay blocks until next gesture
    });
  }
  return sharedCtx;
}

/**
 * Plays subtle, minimal Windows-inspired Web Audio feedback sounds (zero external assets).
 */
export function playUiSound(kind: UiSoundKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    delay = 0,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now + delay);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + duration);
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (kind) {
    case 'click':
      tone(620, 420, 0.055, 0.035, 'triangle');
      break;
    case 'open':
      tone(380, 560, 0.09, 0.04, 'sine');
      tone(560, 720, 0.08, 0.028, 'sine', 0.045);
      break;
    case 'minimize':
      tone(500, 260, 0.1, 0.03, 'sine');
      break;
    case 'maximize':
      tone(320, 580, 0.1, 0.03, 'sine');
      break;
    case 'close':
      tone(340, 210, 0.085, 0.032, 'triangle');
      break;
    case 'blocked':
      tone(190, 140, 0.11, 0.04, 'sawtooth');
      break;
    case 'success':
      tone(523.25, 523.25, 0.08, 0.03, 'sine');
      tone(659.25, 659.25, 0.12, 0.032, 'sine', 0.07);
      break;
  }
}
