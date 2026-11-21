/**
 * 캡슐 아이콘 — 지도 마커, 목록, 알림 배너, 열기 화면에서 모두 이 컴포넌트를 쓴다.
 * 흰 원 안에 타임캡슐 그림:
 *   열기 전(안개·잠김·열 수 있음) = 닫힌 타임캡슐 / 열고 난 뒤(내가 연 것·내가 묻은 것) = 열린 타임캡슐
 * 상태는 그림 + 작은 표시로도 구분한다 (햇빛 아래서도 읽히게):
 *   안개 = 흐릿한 닫힌 캡슐 + "?" / 잠김 = 닫힌 캡슐 + 자물쇠 / 열 수 있음 = 주황 테두리 + 흔들림 / 열림 = 열린 캡슐
 * pin: 지도 마커용 — 아래 꼬리가 붙고, 꼬리 끝이 그 자리를 가리킨다 (MapOverlay yAnchor=1)
 */
import type { CSSProperties } from 'react';
import type { Stage } from '../../api/types';
import closedImg from '../../assets/capsule-icon-closed.webp';
import openImg from '../../assets/capsule-icon-open.webp';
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
  /** 내가 묻은 캡슐 */
  mine?: boolean;
  /** 열림: 보낸 사람 (프로필 사진이 있으면 작은 배지로) */
  ownerName?: string;
  ownerImageUrl?: string | null;
  /** 묶음 개수 (2 이상이면 숫자 배지) */
  count?: number;
  /** 묶음 숫자 색: muted = 내 추억·연 추억뿐(회색) / friend = 아직 안 연 친구 추억 포함(검정) / openable = 지금 열 수 있는 추억 포함(주황) */
  countTone?: 'muted' | 'friend' | 'openable';
  size?: number;
  /** 지도 마커 모양 (아래 꼬리) */
  pin?: boolean;
  onClick?(): void;
  title?: string;
}

function LockGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.6" fill="currentColor" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CapsuleIcon({ state, mine, ownerName, ownerImageUrl, count, countTone = 'friend', size, pin, onClick, title }: Props) {
  const label = title ?? (mine ? '내가 묻은 추억' : LABEL[state]);
  const style = size ? ({ '--capsule-icon-size': `${size}px` } as CSSProperties) : undefined;
  const Tag = onClick ? 'button' : 'span';
  const open = state === 'opened';
  return (
    <Tag
      className={`capsule-icon capsule-icon--${state}${mine ? ' capsule-icon--mine' : ''}${pin ? ' capsule-icon--pin' : ''}`}
      style={style}
      onClick={onClick}
      aria-label={label}
      title={label}
      {...(onClick ? { type: 'button' as const } : {})}
    >
      <span className="capsule-icon-bubble">
        <img className="capsule-icon-img" src={open ? openImg : closedImg} alt="" draggable={false} />
      </span>
      {state === 'fog' && <span className="capsule-icon-badge capsule-icon-badge--fog">?</span>}
      {state === 'locked' && (
        <span className="capsule-icon-badge capsule-icon-badge--lock">
          <LockGlyph />
        </span>
      )}
      {open && !mine && ownerImageUrl && <img className="capsule-icon-avatar" src={ownerImageUrl} alt="" title={ownerName} />}
      {count && count > 1 ? <span className={`capsule-icon-count capsule-icon-count--${countTone}`}>{count}</span> : null}
    </Tag>
  );
}
