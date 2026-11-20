/** 사진(5장) · 동영상(1개, 2분) · 음성(1개, 2분) 고르기 */
import { useRef, useState } from 'react';
import { formatDuration } from '../../lib/format';
import { LIMITS, baseMime, formatBytes, isAllowed, preparePhoto, readVideoDuration } from './media';
import type { BuryForm } from './useBuryForm';
import { VoiceRecorderSheet } from './VoiceRecorderSheet';

export function MediaPicker({ f }: { f: BuryForm }) {
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const onPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setMsg(null);
    const room = LIMITS.PHOTO.count - f.counts.PHOTO;
    const list = [...files];
    if (list.length > room) setMsg(`사진은 최대 5장이에요. ${room}장만 담았어요`);
    setBusy(true);
    for (const file of list.slice(0, room)) {
      const mime = baseMime(file);
      if (!isAllowed('PHOTO', mime)) {
        setMsg('JPEG, PNG, HEIC, WebP 사진만 담을 수 있어요');
        continue;
      }
      const p = await preparePhoto(file);
      if (p.blob.size > LIMITS.PHOTO.bytes) {
        setMsg('사진은 한 장에 10MB까지예요');
        continue;
      }
      f.addMedia({ type: 'PHOTO', blob: p.blob, mime: p.mime });
    }
    setBusy(false);
  };

  const onVideo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setMsg(null);
    const mime = baseMime(file);
    if (!isAllowed('VIDEO', mime)) return setMsg('MP4, MOV 동영상만 담을 수 있어요');
    if (file.size > LIMITS.VIDEO.bytes) return setMsg('동영상은 200MB까지예요');
    setBusy(true);
    const dur = await readVideoDuration(file);
    setBusy(false);
    if (dur == null) return setMsg('동영상 길이를 읽지 못했어요. 다른 파일을 골라 주세요');
    if (Math.round(dur) > LIMITS.VIDEO.sec) return setMsg(`동영상은 2분까지예요 (이 동영상은 ${formatDuration(dur)})`);
    f.addMedia({ type: 'VIDEO', blob: file, mime, durationSec: Math.max(1, Math.round(dur)) });
  };

  return (
    <section className="stack">
      <span className="label">사진 · 동영상 · 음성 (선택)</span>
      <div className="row media-buttons">
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.PHOTO >= LIMITS.PHOTO.count} onClick={() => photoInput.current?.click()}>
          📷 사진 {f.counts.PHOTO}/5
        </button>
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.VIDEO >= 1} onClick={() => videoInput.current?.click()}>
          🎬 동영상 {f.counts.VIDEO}/1
        </button>
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.AUDIO >= 1} onClick={() => setRecording(true)}>
          🎙 음성 {f.counts.AUDIO}/1
        </button>
      </div>
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp" multiple hidden onChange={(e) => { void onPhotos(e.target.files); e.target.value = ''; }} />
      <input ref={videoInput} type="file" accept="video/mp4,video/quicktime" hidden onChange={(e) => { void onVideo(e.target.files); e.target.value = ''; }} />
      {busy && <p className="hint">파일 준비 중…</p>}
      {msg && <p className="error-text">{msg}</p>}

      {f.media.length > 0 && (
        <ul className="media-grid">
          {f.media.map((m) => (
            <li key={m.localId} className={`media-tile media-tile--${m.status}`}>
              {m.type === 'PHOTO' && <img src={m.previewUrl} alt="" />}
              {m.type === 'VIDEO' && <video src={m.previewUrl} muted playsInline preload="metadata" />}
              {m.type === 'AUDIO' && <span className="media-audio">🎙 {formatDuration(m.durationSec ?? 0)}</span>}
              <span className="media-meta">
                {m.type === 'VIDEO' ? `🎬 ${formatDuration(m.durationSec ?? 0)} · ` : ''}
                {formatBytes(m.blob.size)}
              </span>
              {(m.status === 'uploading' || m.status === 'uploaded') && (
                <span className="media-progress" style={{ width: `${Math.round(m.progress * 100)}%` }} />
              )}
              {m.status === 'error' && <span className="media-error">실패</span>}
              {m.status === 'uploaded' && <span className="media-ok">✓</span>}
              {!f.submitting && (
                <button type="button" className="media-remove" onClick={() => f.removeMedia(m.localId)} aria-label="빼기">
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {recording && (
        <VoiceRecorderSheet
          onClose={() => setRecording(false)}
          onDone={(r) => {
            f.addMedia({ type: 'AUDIO', blob: r.blob, mime: r.mime, durationSec: r.durationSec });
            setRecording(false);
          }}
        />
      )}
    </section>
  );
}
