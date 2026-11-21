/** 지도에서 묶음 아이콘을 눌렀을 때 뜨는 카드: "이 자리의 추억 N개" 목록. 하나를 누르면 그 추억을 고른다 */
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { formatDistance } from '../../lib/geo';
import { capsuleTitle, stageBadge } from './discovery';
import type { MapCapsule } from './useMapCapsules';

function stageLabel(c: MapCapsule): string {
  if (c.stage === 'MINE') return '내 추억';
  if (c.stage === 'OPENED') return '연 추억';
  return stageBadge(c);
}

export function ClusterCard({ items, onPick, onClose }: { items: MapCapsule[]; onPick(id: number): void; onClose(): void }) {
  // 열 수 있음 → 발견 중 → 연 추억 → 내 추억, 같은 단계면 가까운 순
  const order: Record<string, number> = { OPENABLE: 0, REVEALED: 1, FOG: 2, OPENED: 3, MINE: 4 };
  const sorted = [...items].sort((a, b) => order[a.stage] - order[b.stage] || (a.distance ?? Infinity) - (b.distance ?? Infinity));
  return (
    <div className="nav-sheet nav-card cluster-card">
      <div className="cluster-head">
        <strong>이 자리의 추억 {items.length}개</strong>
        <button className="nav-close cluster-close" onClick={onClose} aria-label="닫기">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <ul className="discovery-list cluster-list">
        {sorted.map((c) => (
          <li key={c.id}>
            <button className="discovery-item" onClick={() => onPick(c.id)}>
              <CapsuleIcon state={c.state} mine={c.mine} size={36} />
              <span className="discovery-name">
                <strong>{c.mine ? '내가 묻은 추억' : capsuleTitle(c)}</strong>
                {c.placeName && c.stage !== 'FOG' && <span className="cluster-place">{c.placeName}</span>}
              </span>
              <span className={`discovery-badge discovery-badge--${c.stage.toLowerCase()}`}>{stageLabel(c)}</span>
              <span className="discovery-distance">{c.distance != null ? formatDistance(c.distance) : '—'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
