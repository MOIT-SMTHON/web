/**
 * 캡슐 아이콘 — 상태 4가지(안개 / 잠김 / 열 수 있음 / 열림)를 받는 컴포넌트 하나.
 * 지도 CustomOverlay, 목록, 열기 화면에서 모두 이 컴포넌트를 쓴다.
 * 색만이 아니라 모양으로도 구분한다 (햇빛 아래서도 읽히게):
 *   안개 = 점선 원 + "?" / 잠김 = 둥근 사각 + 자물쇠 / 열 수 있음 = 빛나는 육각 + 흔들림 / 열림 = 원 + 보낸 사람 이니셜
 * 디자인 단계에서는 이 파일의 SVG와 capsule-icon.css만 바꾼다.
 */
import type { CSSProperties } from 'react';
import type { Stage } from '../../api/types';
import './capsule-icon.css';

export type CapsuleState = 'fog' | 'locked' | 'openable' | 'opened';

export function stageToState(stage: Stage): CapsuleState {
  switch (stage) {
    case 'FOG':
      return 'fog';
    case 'REVEALED':
      return 'locked';
    case 'OPENABLE':
      return 'openable';
    case 'OPENED':
    case 'MINE':
      return 'opened';
  }
}

const LABEL: Record<CapsuleState, string> = {
  fog: '근처 어딘가의 추억',
  locked: '잠긴 추억',
  openable: '열 수 있는 추억',
  opened: '열린 추억',
};

interface Props {
  state: CapsuleState;
  /** 내가 묻은 캡슐 (열림 상태에서 배지) */
  mine?: boolean;
  /** 열림: 보낸 사람 표시 (닉네임 첫 글자 또는 프로필 사진) */
  ownerName?: string;
  ownerImageUrl?: string | null;
  /** 묶음 개수 (2 이상이면 숫자 배지) */
  count?: number;
  size?: number;
  onClick?(): void;
  title?: string;
}

export function CapsuleIcon({ state, mine, ownerName, ownerImageUrl, count, size, onClick, title }: Props) {
  const label = title ?? (mine ? '내가 묻은 추억' : LABEL[state]);
  const style = size ? ({ '--capsule-icon-size': `${size}px` } as CSSProperties) : undefined;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      className={`capsule-icon capsule-icon--${state}${mine ? ' capsule-icon--mine' : ''}`}
      style={style}
      onClick={onClick}
      aria-label={label}
      title={label}
      {...(onClick ? { type: 'button' as const } : {})}
    >
      <svg viewBox="0 0 40 40" className="capsule-icon-shape" aria-hidden>
        {state === 'fog' && (
          <>
            <circle cx="20" cy="20" r="17" className="ci-fill" strokeDasharray="4 3" />
            <text x="20" y="26.5" textAnchor="middle" className="ci-glyph">?</text>
          </>
        )}
        {state === 'locked' && (
          <>
            <rect x="4" y="4" width="32" height="32" rx="9" className="ci-fill" />
            <rect x="13" y="19" width="14" height="10" rx="2" className="ci-glyph-shape" />
            <path d="M16 19v-3a4 4 0 0 1 8 0v3" className="ci-glyph-line" />
          </>
        )}
        {state === 'openable' && (
          <>
            <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" className="ci-fill" />
            <path d="M14 21l4 4 8-9" className="ci-glyph-line" />
          </>
        )}
        {state === 'opened' && (
          <>
            <circle cx="20" cy="20" r="17" className="ci-fill" />
            {!ownerImageUrl && (
              <text x="20" y="26" textAnchor="middle" className="ci-glyph ci-glyph--initial">
                {(ownerName ?? '').trim().slice(0, 1) || '♥'}
              </text>
            )}
          </>
        )}
      </svg>
      {state === 'opened' && ownerImageUrl && <img className="capsule-icon-avatar" src={ownerImageUrl} alt="" />}
      {count && count > 1 ? <span className="capsule-icon-count">{count}</span> : null}
    </Tag>
  );
}
