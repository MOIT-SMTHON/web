/** 추억 묻기 (/capsules/new) */
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { PageHeader } from '../../components/common/PageHeader';
import { LIMITS } from './media';
import { LocationPicker } from './LocationPicker';
import { LockPicker } from './LockPicker';
import { MediaPicker } from './MediaPicker';
import { useBuryForm } from './useBuryForm';
import { VisibilityPicker } from './VisibilityPicker';
import './bury.css';

export function BuryPage() {
  const f = useBuryForm();
  const navigate = useNavigate();

  // 묻기 성공 → 묻히는 연출 뒤 지도로
  useEffect(() => {
    if (f.createdId == null) return;
    const t = window.setTimeout(() => navigate(`/?focus=${f.createdId}`, { replace: true }), 1400);
    return () => window.clearTimeout(t);
  }, [f.createdId, navigate]);

  if (f.createdId != null) {
    return (
      <main className="page bury-done">
        <div className="bury-sink">
          <CapsuleIcon state="opened" mine size={72} />
        </div>
        <p className="nav-title">추억을 묻었어요</p>
        <p className="muted">친구가 이곳에 오면 발견할 수 있어요</p>
      </main>
    );
  }

  const hasFailed = f.media.some((m) => m.status === 'error');

  return (
    <main className="page">
      <PageHeader title="추억 묻기" />
      <LocationPicker f={f} />
      <div className="field">
        <label htmlFor="placeName">장소 이름 (선택)</label>
        <input id="placeName" className="input" maxLength={50} value={f.placeName} onChange={(e) => f.setPlaceName(e.target.value)} placeholder={f.place ? f.place.name : '예: 처음 스터디한 카페'} />
        {f.place && f.placeName !== f.place.name && (
          <button type="button" className="chip" onClick={() => f.setPlaceName(f.place!.name)}>
            ‘{f.place.name}’ 그대로 쓰기
          </button>
        )}
      </div>
      <div className="field">
        <label htmlFor="body">글 (선택)</label>
        <textarea id="body" className="textarea" maxLength={LIMITS.BODY} value={f.body} onChange={(e) => f.setBody(e.target.value)} placeholder="이곳에서의 추억을 남겨 주세요" />
        <span className="hint" style={{ alignSelf: 'flex-end' }}>
          {f.body.length}/1,000
        </span>
      </div>
      <MediaPicker f={f} />
      <VisibilityPicker f={f} />
      <LockPicker f={f} />

      <div className="bury-submit">
        {f.error && <p className="error-text" role="alert">{f.error}</p>}
        {!f.error && f.problems.length > 0 && <p className="hint">{f.problems[0]}</p>}
        <button className="btn btn-primary btn-block" disabled={f.problems.length > 0 || f.submitting} onClick={() => void f.submit()}>
          {f.submitting ? '묻는 중…' : hasFailed ? '다시 시도' : '여기에 묻기'}
        </button>
      </div>
    </main>
  );
}
