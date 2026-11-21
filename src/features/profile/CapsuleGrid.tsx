/** 추억 격자 (3열). 사진이 있으면 첫 사진, 없으면 캡슐 아이콘 + 장소명 */
import { Link } from 'react-router';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { formatDate, hiddenUntilText } from '../../lib/format';

export interface GridItem {
  id: number;
  placeName?: string;
  thumbnailUrl?: string;
  /** 연 추억이면 묻은 사람 */
  ownerName?: string;
  mine?: boolean;
  videoCount: number;
  audioCount: number;
  /** 격자 아래 줄 (날짜 등) */
  caption?: string;
  /** 내 시간 잠금 추억: 아직 친구에게 안 보임 */
  openAt?: string | null;
}

export function CapsuleGrid({ items }: { items: GridItem[] }) {
  return (
    <ul className="capsule-grid">
      {items.map((c) => {
        const hidden = c.mine ? hiddenUntilText(c.openAt) : '';
        return (
          <li key={c.id}>
            <Link className="grid-tile" to={`/capsules/${c.id}`} aria-label={`${c.placeName || '이름 없는 장소'}${c.caption ? `, ${c.caption}` : ''}${hidden ? `, ${hidden}` : ''}`}>
              {c.thumbnailUrl ? (
                <img src={c.thumbnailUrl} alt="" loading="lazy" />
              ) : (
                <span className="grid-tile-empty">
                  <CapsuleIcon state="opened" mine={c.mine} ownerName={c.ownerName} size={36} />
                </span>
              )}
              <span className="grid-tile-badges" aria-hidden>
                {hidden && <span title={hidden}>⏳</span>}
                {c.videoCount > 0 && <span>🎬</span>}
                {c.audioCount > 0 && <span>🎙</span>}
              </span>
              <span className="grid-tile-caption">
                <span className="grid-tile-place">{c.placeName || '이름 없는 장소'}</span>
                {c.caption && <span className="grid-tile-sub">{c.caption}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** 날짜만 짧게 (격자 아래 줄용) */
export const shortDate = (iso?: string | null) => formatDate(iso).slice(0, 10);
