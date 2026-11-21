const pad = (n: number) => String(n).padStart(2, '0');

/** "2026.11.21 14:05" — 서버는 UTC ISO 8601, 화면은 브라우저 시간대(한국 시간) */
export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "3시간 12분" 같은 남은 시간 */
export function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}일 ${h}시간`;
  if (h) return `${h}시간 ${m}분`;
  if (m) return `${m}분 ${s % 60}초`;
  return `${s}초`;
}

export function mediaSummary(c: { photoCount: number; videoCount: number; audioCount: number }): string {
  return [c.photoCount ? `사진 ${c.photoCount}` : '', c.videoCount ? '동영상' : '', c.audioCount ? '음성' : ''].filter(Boolean).join(' · ');
}
