/** 음성 녹음 시트: 녹음·정지·다시 듣기, 남은 시간 (2분이 되면 자동 정지) */
import { useEffect, useRef, useState } from 'react';
import { formatDuration } from '../../lib/format';
import { LIMITS, baseMime, pickRecorderMime } from './media';

interface Props {
  onDone(r: { blob: Blob; mime: string; durationSec: number }): void;
  onClose(): void;
}

export function VoiceRecorderSheet({ onDone, onClose }: Props) {
  const [state, setState] = useState<'idle' | 'recording' | 'recorded'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; mime: string; durationSec: number; url: string } | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const startedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const cleanup = () => {
    window.clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => () => {
    cleanup();
    if (rec.current?.state === 'recording') rec.current.stop();
  }, []);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('이 브라우저는 녹음을 지원하지 않아요 (HTTPS에서만 동작해요)');
      return;
    }
    const mimeType = pickRecorderMime();
    if (!mimeType) {
      setError('이 브라우저는 녹음을 지원하지 않아요');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('마이크 권한이 필요해요. 설정에서 허용해 주세요');
      return;
    }
    const chunks: Blob[] = [];
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(stream.current, { mimeType });
    } catch {
      cleanup();
      setError('이 기기에서 녹음을 시작하지 못했어요');
      return;
    }
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      const sec = Math.min(LIMITS.AUDIO.sec, Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
      const blob = new Blob(chunks, { type: r.mimeType || mimeType });
      const mime = baseMime(blob);
      cleanup();
      setResult({ blob, mime, durationSec: sec, url: URL.createObjectURL(blob) });
      setState('recorded');
    };
    rec.current = r;
    startedAt.current = Date.now();
    setElapsed(0);
    try {
      r.start(1000);
    } catch {
      cleanup();
      setError('이 기기에서 녹음을 시작하지 못했어요');
      return;
    }
    setState('recording');
    timer.current = window.setInterval(() => {
      const s = (Date.now() - startedAt.current) / 1000;
      setElapsed(s);
      if (s >= LIMITS.AUDIO.sec) r.stop(); // 2분 자동 정지
    }, 250);
  };

  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="음성 녹음" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <strong>음성 녹음</strong>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="recorder">
          <span className={`rec-dot${state === 'recording' ? ' rec-dot--on' : ''}`} />
          <span className="rec-time">{formatDuration(state === 'recorded' ? (result?.durationSec ?? 0) : elapsed)}</span>
          <span className="hint">
            {state === 'recording' ? `남은 시간 ${formatDuration(LIMITS.AUDIO.sec - elapsed)}` : '최대 2분'}
          </span>
        </div>
        {error && <p className="error-text">{error}</p>}
        {state === 'recorded' && result && <audio src={result.url} controls className="audio-full" />}
        <div className="row">
          {state === 'idle' && (
            <button className="btn btn-primary btn-block" onClick={start}>
              ● 녹음 시작
            </button>
          )}
          {state === 'recording' && (
            <button className="btn btn-primary btn-block" onClick={stop}>
              ■ 정지
            </button>
          )}
          {state === 'recorded' && result && (
            <>
              <button className="btn btn-block" onClick={() => { setResult(null); setState('idle'); }}>
                다시 녹음
              </button>
              <button className="btn btn-primary btn-block" onClick={() => onDone({ blob: result.blob, mime: result.mime, durationSec: result.durationSec })}>
                담기
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
