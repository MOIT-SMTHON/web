const pad = (n: number) => String(n).padStart(2, '0');

/** "2026.11.21 14:05" — 서버는 UTC ISO 8601, 화면은 브라우저 시간대(한국 시간) */
export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "11월 21일 18:05" — 시간 잠금 안내용 */
export function formatMonthDayTime(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 내 시간 잠금 추억: 아직 친구에게 안 보이면 "11월 21일 18:05부터 친구에게 보여요", 아니면 '' */
export function hiddenUntilText(openAt: string | undefined | null, now = Date.now()): string {
  if (!openAt || new Date(openAt).getTime() <= now) return '';
  return `${formatMonthDayTime(openAt)}부터 친구에게 보여요`;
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

/** "방금", "3분 전", "2시간 전", "어제", "5일 전", 그보다 오래면 "2026.11.03" */
export function formatRelative(iso: string | undefined | null, now = Date.now()): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.floor((now - t) / 1000));
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  const d = Math.floor(s / 86400);
  if (d === 1) return '어제';
  if (d < 7) return `${d}일 전`;
  const dt = new Date(t);
  return `${dt.getFullYear()}.${pad(dt.getMonth() + 1)}.${pad(dt.getDate())}`;
}
