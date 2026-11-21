/** 캡슐 열기 (/capsules/:id): 잠금 상태 → (질문·비밀번호) → 추억 카드 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { CapsuleIcon, stageToState } from '../../components/capsule/CapsuleIcon';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { LockAnswerInput, isAnswerComplete } from '../../components/lock/LockAnswerInput';
import { formatDistance } from '../../lib/geo';
import { formatRemaining } from '../../lib/format';
import { OPEN_RADIUS_M } from '../../lib/stages';
import { ProgressBar } from '../map/NavSheet';
import { MemoryCard } from './MemoryCard';
import { CapsuleEditForm } from './CapsuleEditForm';
import { useCapsule } from './useCapsule';
import './capsule.css';

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

export function CapsulePage() {
  const id = Number(useParams().id);
  const { user } = useAuth();
  const c = useCapsule(id);
  const [answer, setAnswer] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const mine = c.content?.owner.id === user?.id;
  const editableUntilMs = mine && c.content?.editableUntil ? new Date(c.content.editableUntil).getTime() : null;

  const lockedOutUntil = c.feedback?.kind === 'lockedOut' ? c.feedback.until : null;
  const openAt = c.info?.openAt ?? (c.feedback?.kind === 'notYet' ? c.feedback.openAt : undefined);
  const openAtMs = openAt ? new Date(openAt).getTime() : null;
  const now = useNow(lockedOutUntil != null || openAtMs != null || editableUntilMs != null);
  const canEdit = editableUntilMs != null && editableUntilMs > now;

  useEffect(() => {
    if (c.feedback?.kind === 'wrong') {
      setShakeKey(c.feedback.key);
      setAnswer('');
    }
  }, [c.feedback]);

  if (!Number.isFinite(id)) return <Empty>잘못된 주소예요</Empty>;

  return (
    <main className="page">
      <PageHeader title="추억" back={-1} />
      {c.status === 'loading' && <Loading />}
      {c.status === 'error' && c.loadError && <ErrorState error={c.loadError} onRetry={c.reload} />}
      {c.status === 'notFound' && <Empty>캡슐을 찾을 수 없어요</Empty>}
      {c.status === 'content' && c.content && (
        <div className="memory-reveal">
          {editing && canEdit ? (
            <CapsuleEditForm
              c={c.content}
              onCancel={() => setEditing(false)}
              onSaved={(n) => {
                c.setContent(n);
                setEditing(false);
              }}
            />
          ) : (
            <>
              <MemoryCard c={c.content} isMine={mine} />
              {canEdit && (
                <button className="btn btn-block" onClick={() => setEditing(true)}>
                  고치기 · {formatRemaining(editableUntilMs! - now)} 남음
                </button>
              )}
            </>
          )}
          <Link className="btn btn-block" to={`/?focus=${c.content.id}`}>
            지도에서 보기
          </Link>
        </div>
      )}
      {c.status === 'locked' && (
        <section className="capsule-locked">
          {(() => {
            const info = c.info;
            const state = c.justOpened ? 'openable' : info ? stageToState(info.stage) : 'fog';
            const stage = info?.stage;
            const lock = info?.lock;
            const kind = lock?.type === 'PIN' ? ('PIN' as const) : lock?.type === 'QUESTION' || lock?.type === 'CUSTOM' ? lock.question : undefined;
            const needsAnswer = !!kind;
            const lockedOut = lockedOutUntil != null && lockedOutUntil > now;
            const notYet = openAtMs != null && openAtMs > now;
            const canSubmit = stage === 'OPENABLE' && !lockedOut && !notYet && (!needsAnswer || isAnswerComplete(kind!, answer));
            return (
              <>
                <div key={shakeKey} className={`capsule-hero${shakeKey ? ' shake' : ''}${c.justOpened ? ' capsule-hero--opening' : ''}`}>
                  <CapsuleIcon state={state} size={96} />
                </div>
                {!c.coordsReady && <p className="muted">내 위치를 찾는 중…</p>}
                {c.coordsReady && !info && <p className="muted">아직 400m 밖이에요. 친구의 추억 가까이 가면 열 수 있어요</p>}
                {info && stage !== 'OPENABLE' && (
                  <>
                    <p className="nav-title">{stage === 'FOG' ? '근처 어딘가에 있어요' : '정확한 위치가 보여요'}</p>
                    <p className="muted">
                      {formatDistance(Math.max(0, info.distance - OPEN_RADIUS_M))} 더 가까이 가면 열 수 있어요 (지금 {formatDistance(info.distance)})
                    </p>
                    <ProgressBar distance={info.distance} />
                    <Link className="btn btn-block" to={`/?focus=${id}`}>
                      지도에서 찾기
                    </Link>
                  </>
                )}
                {info && stage === 'OPENABLE' && !c.justOpened && (
                  <>
                    {info.owner && (
                      <p className="muted">
                        {info.owner.nickname}의 추억{info.placeName ? ` · ${info.placeName}` : ''}
                      </p>
                    )}
                    {notYet && openAtMs && <p className="nav-title">열리기까지 {formatRemaining(openAtMs - now)}</p>}
                    {(lock?.type === 'QUESTION' || lock?.type === 'CUSTOM') && lock.question && <p className="nav-title">{lock.question.text}</p>}
                    {lock?.type === 'PIN' && <p className="nav-title">비밀번호 4자리를 넣어 주세요</p>}
                    {needsAnswer && <LockAnswerInput kind={kind!} value={answer} onChange={setAnswer} autoFocus disabled={lockedOut || notYet} />}
                    {c.feedback?.kind === 'wrong' && <p className="error-text">답이 맞지 않아요. 남은 기회 {c.feedback.remaining}번</p>}
                    {lockedOut && lockedOutUntil && (
                      <p className="error-text">5번 틀려서 잠시 열 수 없어요. {formatRemaining(lockedOutUntil - now)} 뒤에 다시 시도해 주세요</p>
                    )}
                    {c.feedback?.kind === 'tooFar' && <p className="error-text">아직 멀어요 ({formatDistance(c.feedback.distance)}). 조금 더 가까이 가 주세요</p>}
                    {c.feedback?.kind === 'error' && <p className="error-text">{c.feedback.message}</p>}
                    <button className="btn btn-primary btn-block" disabled={!canSubmit || c.opening} onClick={() => void c.open(needsAnswer ? answer : undefined)}>
                      {c.opening ? '여는 중…' : '열기'}
                    </button>
                  </>
                )}
                {c.justOpened && <p className="nav-title">추억이 열려요…</p>}
              </>
            );
          })()}
        </section>
      )}
    </main>
  );
}
