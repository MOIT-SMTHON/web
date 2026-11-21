import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { useLocation } from '../../location/LocationProvider';
import { formatDate, mediaSummary } from '../../lib/format';
import { useProfile } from './useProfile';
import { ProfileEditor } from './ProfileEditor';
import { PushToggle } from './PushToggle';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import '../friends/friends.css';
import './profile.css';

const VIS: Record<string, string> = { FRIENDS: '친구 전체', SELECTED: '일부 친구', PRIVATE: '나만' };
const LOCK: Record<string, string> = { NONE: '잠금 없음', QUESTION: '질문 잠금', CUSTOM: '직접 쓴 질문', PIN: '비밀번호' };
/** 추억 목록은 한 쪽에 이만큼씩 */
const PAGE_SIZE = 5;

function EyeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

/** 목록 아래 쪽 넘기기: ‹ 1 / 3 › (한 쪽뿐이어도 보여 주고 화살표만 비활성) */
function Pager({ page, total, onChange }: { page: number; total: number; onChange(p: number): void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total === 0) return null;
  const cur = Math.min(page, pages - 1);
  const Chevron = ({ d }: { d: string }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
  return (
    <nav className="pager" aria-label="추억 목록 쪽">
      <button className="pager-btn" onClick={() => onChange(cur - 1)} disabled={cur <= 0} aria-label="이전 쪽">
        <Chevron d="m15 5-7 7 7 7" />
      </button>
      <span className="pager-dots" aria-hidden="true">
        {Array.from({ length: pages }, (_, i) => (
          <i key={i} className={i === cur ? 'on' : undefined} />
        ))}
      </span>
      <span className="pager-count" aria-live="polite">
        {cur + 1} / {pages}
      </span>
      <button className="pager-btn" onClick={() => onChange(cur + 1)} disabled={cur >= pages - 1} aria-label="다음 쪽">
        <Chevron d="m9 5 7 7-7 7" />
      </button>
    </nav>
  );
}

export function ProfilePage() {
  const { logout } = useAuth();
  const loc = useLocation();
  const p = useProfile();
  const [tab, setTab] = useState<'mine' | 'opened'>('mine');
  const [page, setPage] = useState(0);
  // 탭을 바꾸면 첫 쪽부터
  const changeTab = (t: 'mine' | 'opened') => {
    setTab(t);
    setPage(0);
  };
  const pageOf = <T,>(items: T[]) => {
    const last = Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1);
    const at = Math.min(page, last); // 목록이 줄어도 빈 쪽이 되지 않게
    return items.slice(at * PAGE_SIZE, at * PAGE_SIZE + PAGE_SIZE);
  };

  return (
    <main className="page">
      <PageHeader title="내 정보" />
      {p.me.data ? (
        <section className="card">
          <ProfileEditor me={p.me.data} onChange={(m) => p.me.setData(() => m)} />
          <div className="stats">
            <div>
              <strong>{p.me.data.stats.buriedCount}</strong>
              <span>묻은 추억</span>
            </div>
            <div>
              <strong>{p.me.data.stats.openedCount}</strong>
              <span>연 추억</span>
            </div>
            <div>
              <strong>{p.me.data.stats.openedByFriendsCount}</strong>
              <span>내 추억을 연 친구</span>
            </div>
          </div>
        </section>
      ) : p.me.error ? (
        <ErrorState error={p.me.error} onRetry={p.me.reload} />
      ) : (
        <Loading />
      )}

      <div className="segmented" role="tablist">
        <button aria-pressed={tab === 'mine'} onClick={() => changeTab('mine')}>
          내가 묻은 추억
        </button>
        <button aria-pressed={tab === 'opened'} onClick={() => changeTab('opened')}>
          내가 연 추억
        </button>
      </div>

      {tab === 'mine' ? (
        p.mine.loading && !p.mine.data ? (
          <Loading />
        ) : p.mine.error ? (
          <ErrorState error={p.mine.error} onRetry={p.mine.reload} />
        ) : !p.mine.data?.length ? (
          <Empty>
            아직 묻은 추억이 없어요.
            <Link className="btn btn-primary btn-sm" to="/capsules/new">
              첫 추억 묻기
            </Link>
          </Empty>
        ) : (
          <>
            <ul className="memory-list">
              {pageOf(p.mine.data).map((c) => (
                <li key={c.id}>
                  <Link className="memory-row" to={`/capsules/${c.id}`}>
                    <div className="memory-row-head">
                      {c.thumbnailUrl ? <img className="memory-row-thumb" src={c.thumbnailUrl} alt="" /> : <CapsuleIcon state="opened" mine size={44} />}
                      <div className="memory-row-title">
                        <strong>{c.placeName || '이름 없는 장소'}</strong>
                        <span>{formatDate(c.createdAt)}</span>
                      </div>
                      <span className={`memory-row-stat${c.openedCount ? ' memory-row-stat--on' : ''}`} title="이 추억을 연 친구 수">
                        <EyeIcon />
                        {c.openedCount}
                      </span>
                    </div>
                    {(c.bodyPreview || mediaSummary(c)) && <p className="memory-row-body">{c.bodyPreview || mediaSummary(c)}</p>}
                    <div className="memory-row-tags">
                      <span className="memory-tag">{VIS[c.visibility]}</span>
                      <span className="memory-tag">{LOCK[c.lockType]}</span>
                      {c.openedCount > 0 && <span className="memory-tag memory-tag--accent">{c.openedCount}명이 열었어요</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} total={p.mine.data.length} onChange={setPage} />
          </>
        )
      ) : p.opened.loading && !p.opened.data ? (
        <Loading />
      ) : p.opened.error ? (
        <ErrorState error={p.opened.error} onRetry={p.opened.reload} />
      ) : !p.opened.data?.length ? (
        <Empty>아직 연 추억이 없어요. 친구의 추억에 100m까지 다가가면 열 수 있어요.</Empty>
      ) : (
        <>
          <ul className="memory-list">
            {pageOf(p.opened.data).map((c) => (
              <li key={c.id}>
                <Link className="memory-row" to={`/capsules/${c.id}`}>
                  <div className="memory-row-head">
                    {c.thumbnailUrl ? (
                      <img className="memory-row-thumb" src={c.thumbnailUrl} alt="" />
                    ) : (
                      <CapsuleIcon state="opened" ownerName={c.owner.nickname} ownerImageUrl={c.owner.profileImageUrl} size={44} />
                    )}
                    <div className="memory-row-title">
                      <strong>{c.placeName || '이름 없는 장소'}</strong>
                      <span>{formatDate(c.openedAt)}에 열었어요</span>
                    </div>
                  </div>
                  {(c.bodyPreview || mediaSummary(c)) && <p className="memory-row-body">{c.bodyPreview || mediaSummary(c)}</p>}
                  <div className="memory-row-tags">
                    <span className="memory-tag">{c.owner.nickname}의 추억</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} total={p.opened.data.length} onChange={setPage} />
        </>
      )}

      <section className="card">
        {loc.demo.allowed && (
          <div className="row-between">
            <div className="stack" style={{ gap: 0 }}>
              <strong>테스트·데모 모드</strong>
              <span className="hint">지도를 길게 눌러 가상 위치로 이동해요 (걷지 않고 400→200→100m 확인)</span>
            </div>
            <button className="btn btn-sm" aria-pressed={loc.demo.enabled} onClick={() => loc.demo.setEnabled(!loc.demo.enabled)}>
              {loc.demo.enabled ? '끄기' : '켜기'}
            </button>
          </div>
        )}
        <PushToggle />
        <NotificationSettingsSection />
        <Link className="btn btn-sm" to="/permissions">
          권한 안내 다시 보기
        </Link>
      </section>
      <button className="btn btn-danger btn-block" onClick={() => void logout()}>
        로그아웃
      </button>
    </main>
  );
}
