/** 미디어 준비: 사진 줄이기, 동영상 길이 읽기, 녹음 형식 고르기 (기획서 6장) */
import type { MediaType } from '../../api/types';

export const LIMITS = {
  PHOTO: { count: 5, bytes: 10 * 1024 * 1024 },
  VIDEO: { count: 1, bytes: 200 * 1024 * 1024, sec: 120 },
  AUDIO: { count: 1, bytes: 20 * 1024 * 1024, sec: 120 },
  BODY: 1000,
} as const;

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
const AUDIO_TYPES = ['audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/webm', 'audio/ogg'];

const EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif', webp: 'image/webp',
  mp4: 'video/mp4', mov: 'video/quicktime', qt: 'video/quicktime', m4v: 'video/mp4',
  // 서버가 받지 않는 형식이지만, 형식 정보가 빈 파일도 "3GP라서 안 됨"을 알려 주려고 알아본다
  '3gp': 'video/3gpp', '3g2': 'video/3gpp2',
};

/** 일부 안드로이드 카메라가 주는 3GP (서버 미지원) */
export const isThreeGp = (mime: string) => mime === 'video/3gpp' || mime === 'video/3gpp2';

/** "audio/webm;codecs=opus" → "audio/webm". 빈 형식은 확장자로 추정 */
export function baseMime(file: Blob & { name?: string }): string {
  const t = (file.type || '').split(';')[0].trim().toLowerCase();
  if (t) return t;
  const ext = file.name?.split('.').pop()?.toLowerCase() ?? '';
  return EXT[ext] ?? '';
}

export function isAllowed(type: MediaType, mime: string): boolean {
  const list = type === 'PHOTO' ? PHOTO_TYPES : type === 'VIDEO' ? VIDEO_TYPES : AUDIO_TYPES;
  return list.includes(mime);
}

const MAX_EDGE = 1920;
const JPEG_QUALITY = 0.8;

/** 긴 변 1920px, JPEG 0.8로 줄인다. 브라우저가 못 여는 형식(예: 크롬의 HEIC)은 원본을 그대로 쓴다 */
export async function preparePhoto(file: File, maxEdge: number = MAX_EDGE): Promise<{ blob: Blob; mime: string }> {
  const mime = baseMime(file);
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', JPEG_QUALITY));
    if (blob && (blob.size < file.size || mime !== 'image/jpeg' || scale < 1)) return { blob, mime: 'image/jpeg' };
    return { blob: file, mime };
  } catch {
    return { blob: file, mime };
  }
}

/** 동영상 길이(초). 못 읽으면 null */
export function readVideoDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    v.src = url;
  });
}

/** 녹음 형식: audio/mp4 우선(아이폰·안드로이드 교차 재생), 안 되면 webm */
export function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  for (const t of ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return undefined;
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}
