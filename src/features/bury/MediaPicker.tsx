/**
 * 사진(5장) · 동영상(1개, 2분) · 음성(1개, 2분) 담기.
 * 휴대폰: 사진·동영상 버튼을 누르면 "촬영하기 / 앨범에서 고르기" 시트. 촬영은 기본 카메라 앱(capture).
 * PC: capture가 무시되므로 시트 없이 바로 파일 선택.
 * 찍은 파일도 고른 파일과 똑같이 형식·크기·길이 검사 → 사진 줄이기 → 업로드를 탄다.
 */
import { useRef, useState } from 'react';
import { formatDuration } from '../../lib/format';
import { LIMITS, baseMime, formatBytes, isAllowed, isThreeGp, preparePhoto, readVideoDuration } from './media';
import type { BuryForm } from './useBuryForm';
import { VoiceRecorderSheet } from './VoiceRecorderSheet';

/** 손가락으로 쓰는 기기(휴대폰·태블릿)인지: 촬영/앨범 시트를 보여 줄지 */
const isTouchDevice = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

type Kind = 'PHOTO' | 'VIDEO';

export function MediaPicker({ f }: { f: BuryForm }) {
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const photoCamera = useRef<HTMLInputElement>(null);
  const videoCamera = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Kind | null>(null);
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
    if (!file) return; // 촬영·선택 취소
    setMsg(null);
    const mime = baseMime(file);
    if (isThreeGp(mime)) return setMsg('이 휴대폰은 3GP 형식으로 찍었어요. 아직 올릴 수 없어요. 카메라 설정에서 형식을 MP4로 바꾸거나, 앨범에서 다른 동영상을 골라 주세요');
    if (!isAllowed('VIDEO', mime)) return setMsg('MP4, MOV 동영상만 담을 수 있어요');
    if (file.size > LIMITS.VIDEO.bytes)
      return setMsg(`200MB가 넘었어요 (${formatBytes(file.size)}). 카메라 설정에서 화질(해상도)을 낮추거나 더 짧게 찍어 주세요`);
    setBusy(true);
    const dur = await readVideoDuration(file);
    setBusy(false);
    if (dur == null) return setMsg('동영상 길이를 읽지 못했어요. 다른 파일을 골라 주세요');
    if (Math.round(dur) > LIMITS.VIDEO.sec)
      return setMsg(`2분이 넘었어요 (${formatDuration(dur)}). 휴대폰 앨범에서 2분 이하로 잘라서 다시 올려 주세요`);
    f.addMedia({ type: 'VIDEO', blob: file, mime, durationSec: Math.max(1, Math.round(dur)) });
  };

  /** 사진·동영상 버튼: 휴대폰이면 촬영/앨범 시트, PC면 바로 파일 선택 */
  const pick = (kind: Kind) => {
    if (isTouchDevice()) setSource(kind);
    else (kind === 'PHOTO' ? photoInput : videoInput).current?.click();
  };
  /** 시트에서 고름. iOS는 사용자 탭 안에서 바로 click()해야 열리므로 동기로 부른다 */
  const choose = (camera: boolean) => {
    const kind = source;
    setSource(null);
    if (kind === 'PHOTO') (camera ? photoCamera : photoInput).current?.click();
    if (kind === 'VIDEO') (camera ? videoCamera : videoInput).current?.click();
  };

  return (
    <section className="stack">
      <span className="label">사진 · 동영상 · 음성 (선택)</span>
      <div className="row media-buttons">
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.PHOTO >= LIMITS.PHOTO.count} onClick={() => pick('PHOTO')}>
          📷 사진 {f.counts.PHOTO}/5
        </button>
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.VIDEO >= 1} onClick={() => pick('VIDEO')}>
          🎬 동영상 {f.counts.VIDEO}/1
        </button>
        <button type="button" className="btn btn-sm" disabled={busy || f.counts.AUDIO >= 1} onClick={() => setRecording(true)}>
          🎙 음성 녹음 {f.counts.AUDIO}/1
        </button>
      </div>
      <p className="hint">사진은 5장, 동영상은 2분 · 200MB까지, 음성은 바로 녹음해요 (2분까지)</p>
      {/* 앨범·파일에서 고르기 */}
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp" multiple hidden data-testid="photo-album" onChange={(e) => { void onPhotos(e.target.files); e.target.value = ''; }} />
      <input ref={videoInput} type="file" accept="video/mp4,video/quicktime" hidden data-testid="video-album" onChange={(e) => { void onVideo(e.target.files); e.target.value = ''; }} />
      {/* 바로 촬영 (기본 카메라 앱). 형식을 좁히면 일부 안드로이드 카메라가 안 열려서 image/*, video/* 로 받고, 받은 뒤 위와 같은 검사를 한다 */}
      <input ref={photoCamera} type="file" accept="image/*" capture="environment" hidden data-testid="photo-camera" onChange={(e) => { void onPhotos(e.target.files); e.target.value = ''; }} />
      <input ref={videoCamera} type="file" accept="video/*" capture="environment" hidden data-testid="video-camera" onChange={(e) => { void onVideo(e.target.files); e.target.value = ''; }} />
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
      {source && (
        <div className="sheet-backdrop" onClick={() => setSource(null)}>
          <div className="sheet" role="dialog" aria-label={source === 'PHOTO' ? '사진 담기' : '동영상 담기'} onClick={(e) => e.stopPropagation()}>
            <strong>{source === 'PHOTO' ? '📷 사진 담기' : '🎬 동영상 담기'}</strong>
            <button type="button" className="btn btn-primary btn-block" onClick={() => choose(true)}>
              {source === 'PHOTO' ? '📷 사진 찍기' : '🎬 동영상 찍기'}
            </button>
            <button type="button" className="btn btn-block" onClick={() => choose(false)}>
              🖼 앨범에서 고르기
            </button>
            {source === 'VIDEO' && <p className="hint">2분, 200MB까지 올릴 수 있어요. 길게 찍었다면 앨범에서 잘라서 골라 주세요.</p>}
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setSource(null)}>
              닫기
            </button>
          </div>
        </div>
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
