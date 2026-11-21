/**
 * 지도 위에 떠 있는 안내 카드 = 내비게이션 (4장) + 실시간 발견 목록.
 *  - 기본: 캡슐 아이콘 · 단계 · 거리 · 다음 단계까지 남은 거리, 400 → 200 → 100m 진행 바, 열기 버튼
 *  - "근처 추억 N개"를 누르면: 근처에서 발견 중인 추억 목록 (단계·거리). 누르면 그 추억을 목표로 바꿈
 * 지도에는 목표 하나의 원만 그리므로, 추억이 여러 개여도 지도는 어지럽지 않다.
 */
import { useState } from 'react';
import { hiddenUntilText } from '../../lib/format';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { formatDistance } from '../../lib/geo';
import { DISCOVER_RADIUS_M, OPEN_RADIUS_M, POOR_ACCURACY_M, REVEAL_RADIUS_M } from '../../lib/stages';
import type { LocationStatus } from '../../location/types';
import { capsuleTitle, stageBadge } from './discovery';
import type { MapCapsule } from './useMapCapsules';
import './map-screen.css';

interface Props {
  status: LocationStatus;
  accuracy: number | null;
  isDemo: boolean;
  /** 데모 기능을 연 기기인지 (`?demo=1`) — 아니면 데모 안내 문구를 숨김 */
  demoAllowed: boolean;
  /** 안내 대상(가장 가까운 발견 중 캡슐) 또는 사용자가 누른 캡슐 */
  focus: MapCapsule | null;
  focusIsSelection: boolean;
  /** 실시간 발견 목록 (정렬됨) */
  discovering: MapCapsule[];
  /** 목록에서 추억을 골랐을 때 */
  onPick(id: number): void;
  nearestDistance: number | null;
  error: string | null;
  onOpen(id: number): void;
  onClearSelection(): void;
  onRetryLocation(): void;
  onStepToward?(): void;
}

function nextStep(c: MapCapsule): { title: string; detail: string } {
  const d = c.distance ?? 0;
  switch (c.stage) {
    case 'FOG':
      return { title: '안개 속 어딘가에 추억이 있어요', detail: `${formatDistance(Math.max(0, d - REVEAL_RADIUS_M))} 더 가면 정확한 위치가 보여요` };
    case 'REVEALED':
      return { title: '정확한 위치가 드러났어요', detail: `안쪽 원까지 ${formatDistance(Math.max(0, d - OPEN_RADIUS_M))} 더 가면 열 수 있어요` };
    case 'OPENABLE':
      return { title: '추억을 열 수 있어요', detail: c.lock?.type === 'QUESTION' || c.lock?.type === 'CUSTOM' ? '질문에 답하면 열려요' : c.lock?.type === 'PIN' ? '비밀번호 4자리로 열려요' : '바로 열 수 있어요' };
    case 'OPENED':
      return { title: '내가 연 추억', detail: '언제든 다시 볼 수 있어요' };
    case 'MINE':
      // 시간 잠금: 그 시각 전까지는 친구에게 안 보인다 (서버가 nearby·watch에서 뺌)
      return { title: '내가 묻은 추억', detail: hiddenUntilText(c.openAt) || '언제든 다시 볼 수 있어요' };
  }
}

export function ProgressBar({ distance }: { distance: number }) {
  // 400m 이상 = 0%, 100m 이하 = 100%
  const ratio = Math.min(1, Math.max(0, (DISCOVER_RADIUS_M - distance) / (DISCOVER_RADIUS_M - OPEN_RADIUS_M)));
  const mark = (m: number) => `${((DISCOVER_RADIUS_M - m) / (DISCOVER_RADIUS_M - OPEN_RADIUS_M)) * 100}%`;
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${ratio * 100}%` }} />
      </div>
      <div className="progress-marks">
        <span style={{ left: mark(400) }}>400m</span>
        <span style={{ left: mark(200) }}>200m</span>
        <span style={{ left: mark(100) }}>100m</span>
      </div>
    </div>
  );
}

function DiscoveryList({ items, targetId, onPick }: { items: MapCapsule[]; targetId: number | null; onPick(id: number): void }) {
  return (
    <ul className="discovery-list" aria-label="근처에서 발견한 추억">
      {items.map((c) => (
        <li key={c.id}>
          <button className={`discovery-item${c.id === targetId ? ' discovery-item--on' : ''}`} onClick={() => onPick(c.id)} aria-current={c.id === targetId}>
            <CapsuleIcon state={c.state} size={32} />
            <span className="discovery-name">
              <strong>{capsuleTitle(c)}</strong>
              {c.id === targetId && <span className="discovery-following">따라가는 중</span>}
            </span>
            <span className={`discovery-badge discovery-badge--${c.stage.toLowerCase()}`}>{stageBadge(c)}</span>
            <span className="discovery-distance">{c.distance != null ? formatDistance(c.distance) : '—'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function NavSheet({ status, accuracy, isDemo, demoAllowed, focus, focusIsSelection, discovering, onPick, nearestDistance, error, onOpen, onClearSelection, onRetryLocation, onStepToward }: Props) {
  const [expanded, setExpanded] = useState(false);
  if (status === 'denied' || status === 'unavailable') {
    return (
      <div className="nav-sheet nav-card">
        <p className="nav-title">{status === 'denied' ? '위치 권한이 꺼져 있어요' : '위치를 찾을 수 없어요'}</p>
        <p className="muted">
          {status === 'denied' ? '브라우저 설정에서 위치 권한을 허용해 주세요.' : '실외로 나가거나 잠시 뒤 다시 시도해 주세요.'}
          {demoAllowed && ' 테스트 중이라면 지도를 길게 눌러 가상 위치를 쓸 수 있어요.'}
        </p>
        <button className="btn btn-sm" onClick={onRetryLocation}>
          다시 시도
        </button>
      </div>
    );
  }
  if (status === 'locating') {
    return (
      <div className="nav-sheet nav-card">
        <p className="nav-title">내 위치를 찾는 중…</p>
        {demoAllowed && <p className="hint">지도를 길게 누르면 가상 위치(데모 모드)로 바로 시작할 수 있어요</p>}
      </div>
    );
  }

  const toggleList = discovering.length > 0 && (
    <button className="btn btn-sm nav-list-btn" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
      {expanded ? '목록 닫기' : `근처 추억 ${discovering.length}개`}
    </button>
  );

  return (
    <div className="nav-sheet nav-card">
      {accuracy != null && accuracy > POOR_ACCURACY_M && !isDemo && (
        <p className="nav-warn">GPS 오차가 커요 (±{Math.round(accuracy)}m). 실외에서 더 정확해요</p>
      )}
      {error && <p className="error-text">{error}</p>}
      {expanded && (
        <DiscoveryList
          items={discovering}
          targetId={focus?.id ?? null}
          onPick={(id) => {
            onPick(id);
            setExpanded(false);
          }}
        />
      )}
      {focus ? (
        <>
          <div className="nav-card-main">
            <CapsuleIcon state={focus.state} mine={focus.mine} size={60} />
            <div className="nav-card-info">
              <div className="nav-card-top">
                <span className={`nav-chip nav-chip--${focus.stage.toLowerCase()}`}>{stageBadge(focus) || nextStep(focus).title}</span>
                {focus.owner && focus.stage !== 'FOG' && <span className="nav-chip">{focus.owner.nickname}</span>}
                <span className="nav-distance">{focus.distance != null ? formatDistance(focus.distance) : '—'}</span>
              </div>
              <strong className="nav-title">{nextStep(focus).title}</strong>
              <span className="nav-detail">
                {nextStep(focus).detail}
                {focus.placeName && focus.stage !== 'FOG' ? ` · ${focus.placeName}` : ''}
              </span>
            </div>
            {focusIsSelection && (
              <button className="nav-close" onClick={onClearSelection} aria-label="선택 해제">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </div>
          {(focus.stage === 'FOG' || focus.stage === 'REVEALED' || focus.stage === 'OPENABLE') && focus.distance != null && (
            <ProgressBar distance={focus.distance} />
          )}
          <div className="nav-actions">
            {focus.stage === 'OPENABLE' && (
              <button className="btn btn-primary nav-main-btn" onClick={() => onOpen(focus.id)}>
                열기
              </button>
            )}
            {(focus.stage === 'OPENED' || focus.stage === 'MINE') && (
              <button className="btn nav-main-btn" onClick={() => onOpen(focus.id)}>
                다시 보기
              </button>
            )}
            {isDemo && onStepToward && (focus.stage === 'FOG' || focus.stage === 'REVEALED') && (
              <button className="btn btn-sm nav-demo-btn" onClick={onStepToward}>
                데모: 50m 다가가기
              </button>
            )}
            {toggleList}
          </div>
        </>
      ) : (
        <>
          <p className="nav-title">
            {nearestDistance != null ? `가장 가까운 추억까지 ${formatDistance(nearestDistance)}` : '400m 안에 아직 친구의 추억이 없어요'}
          </p>
          <p className="nav-detail">400m 안에 들어가면 지도에 안개가 나타나요</p>
          {toggleList && <div className="nav-actions">{toggleList}</div>}
        </>
      )}
    </div>
  );
}
