/**
 * Windows .ANI (RIFF ACON) binary encoder — zero dependencies.
 * Spec: RIFF('ACON' 'anih' <36-byte header> ['rate' <4*N bytes>] LIST('fram' 'icon'<cur1> ...))
 */

export const ANI_FLAG_ICON = 0x01;

export interface AniEncodeOptions {
  /** Frame rate in frames per second (clamped to 1..60). */
  fps: number;
}

/**
 * Converts FPS to Windows jiffies (1 jiffy = 1/60 second).
 */
export function fpsToJiffies(fps: number): number {
  const safeFps = Math.max(1, Math.min(60, Number.isFinite(fps) ? fps : 6));
  return Math.max(1, Math.round(60 / safeFps));
}

function writeFourCC(target: Uint8Array, offset: number, code: string): void {
  for (let i = 0; i < 4; i++) {
    target[offset + i] = code.charCodeAt(i);
  }
}

function padEven(len: number): number {
  return len % 2 === 1 ? len + 1 : len;
}

/**
 * Wraps one or more binary Windows .CUR payloads into a valid Windows .ANI animated cursor file.
 */
export function encodeCurFramesToAni(
  curFrames: Uint8Array[],
  options: AniEncodeOptions,
): Uint8Array {
  if (curFrames.length === 0) {
    throw new Error('At least one .cur frame is required to generate an .ani file');
  }

  const frameCount = curFrames.length;
  const jifRate = fpsToJiffies(options.fps);

  // 'anih' chunk: 4-byte FourCC + 4-byte size + 36-byte ANIHEADER
  const anihChunkSize = 8 + 36;

  // 'rate' chunk: 4-byte FourCC + 4-byte size + 4 bytes per frame
  const ratePayloadSize = frameCount * 4;
  const rateChunkSize = 8 + ratePayloadSize;

  // 'LIST' 'fram' chunk: 4('LIST') + 4(size) + 4('fram') + sum(icon chunks)
  let framIconsSize = 0;
  for (const frame of curFrames) {
    framIconsSize += 8 + padEven(frame.byteLength);
  }
  const framListPayloadSize = 4 + framIconsSize; // 'fram' + icon chunks
  const framListChunkSize = 8 + framListPayloadSize;

  // Total RIFF body size = 'ACON' (4) + anih + rate + framList
  const riffBodySize = 4 + anihChunkSize + rateChunkSize + framListChunkSize;
  const output = new Uint8Array(8 + riffBodySize);
  const view = new DataView(output.buffer);

  let pos = 0;
  // RIFF header
  writeFourCC(output, pos, 'RIFF');
  view.setUint32(pos + 4, riffBodySize, true);
  writeFourCC(output, pos + 8, 'ACON');
  pos += 12;

  // 'anih' chunk (36-byte ANIHEADER struct)
  writeFourCC(output, pos, 'anih');
  view.setUint32(pos + 4, 36, true);
  pos += 8;
  view.setUint32(pos + 0, 36, true); // cbSizeof
  view.setUint32(pos + 4, frameCount, true); // cFrames
  view.setUint32(pos + 8, frameCount, true); // cSteps
  view.setUint32(pos + 12, 0, true); // cx (0 = use embedded icon width)
  view.setUint32(pos + 16, 0, true); // cy
  view.setUint32(pos + 20, 0, true); // cBitCount
  view.setUint32(pos + 24, 1, true); // cPlanes
  view.setUint32(pos + 28, jifRate, true); // JifRate (1/60s ticks)
  view.setUint32(pos + 32, ANI_FLAG_ICON, true); // flags (AF_ICON)
  pos += 36;

  // 'rate' chunk (uniform duration per frame)
  writeFourCC(output, pos, 'rate');
  view.setUint32(pos + 4, ratePayloadSize, true);
  pos += 8;
  for (let i = 0; i < frameCount; i++) {
    view.setUint32(pos + i * 4, jifRate, true);
  }
  pos += ratePayloadSize;

  // 'LIST' 'fram' chunk
  writeFourCC(output, pos, 'LIST');
  view.setUint32(pos + 4, framListPayloadSize, true);
  writeFourCC(output, pos + 8, 'fram');
  pos += 12;

  for (const frame of curFrames) {
    writeFourCC(output, pos, 'icon');
    view.setUint32(pos + 4, frame.byteLength, true);
    pos += 8;
    output.set(frame, pos);
    pos += padEven(frame.byteLength);
  }

  return output;
}
