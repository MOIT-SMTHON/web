/**
 * 지도 화면 하단 패널 (끌어서 높이 조절).
 *  - 처음(default): 화면의 약 55%, 반투명 유리. 탭 바가 그 위에 떠 있음
 *  - 내림(collapsed): 아래로 끌면 패널이 완전히 내려가 지도와 떠 있는 탭 바만 보임 ("지도" 탭을 누르면 다시 올라옴)
 *  - 펼침(expanded): 위로 끌면 화면 거의 끝까지, 불투명한 흰색 + 안쪽 스크롤
 *  - 손잡이를 누르면 펼치기 ↔ 처음 높이
 *  - floating: 패널 바로 위에 붙어 함께 움직이는 것 (내 위치 버튼). 패널이 내려가면 탭 바 위에 머묾
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react';
import './home-sheet.css';

export type SheetSnap = 'collapsed' | 'default' | 'expanded';

/** 펼쳤을 때 위에 남겨 둘 지도 띠 (px) */
const EXPANDED_TOP_GAP = 24;

function heights(vh: number): Record<SheetSnap, number> {
  return {
    collapsed: 0,
    default: Math.round(vh * 0.55),
    expanded: vh - EXPANDED_TOP_GAP,
  };
}

interface Props {
  children: ReactNode;
  floating?: ReactNode;
  /** 바깥에서 펼치라고 할 때 (예: 달력 날짜를 눌렀을 때) — 값이 바뀔 때마다 그 높이로 */
  request?: { snap: SheetSnap; seq: number };
  /** 높이가 자리 잡을 때마다 (지도 여백 계산용) */
  onHeightChange?(px: number): void;
  /** 처음 상태 (지도 탭으로 들어오면 내린 채로 시작) */
  initialSnap?: SheetSnap;
  /** 상태가 바뀔 때마다 (홈·지도 탭 표시를 맞출 때 씀) */
  onSnapChange?(snap: SheetSnap): void;
}

export function HomeSheet({ children, floating, request, onHeightChange, onSnapChange, initialSnap = 'default' }: Props) {
  const [vh, setVh] = useState(() => window.innerHeight);
  const [snap, setSnap] = useState<SheetSnap>(initialSnap);
  const [dragH, setDragH] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startH: number; lastY: number; lastT: number; v: number; moved: boolean; id: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const H = heights(vh);
  // 완전히 내려간 상태: 안쪽은 보이지도 눌리지도 않게 (위치 버튼은 그대로)
  const hidden = snap === 'collapsed' && dragH == null;
  const height = dragH ?? H[snap];

  useLayoutEffect(() => {
    if (dragH == null) onHeightChange?.(H[snap]);
  }, [snap, vh, dragH]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onSnapChange?.(snap);
  }, [snap]); // eslint-disable-line react-hooks/exhaustive-deps

  // 패널을 위로 끌기 시작했거나 펼쳐져 있으면 탭 바를 조금 더 투명하게 (tab-bar.css가 이 표시를 본다)
  const rising = snap === 'expanded' || (dragH != null && dragH > H[snap]);
  useEffect(() => {
    const root = document.documentElement;
    if (rising) root.dataset.sheetRising = '';
    else delete root.dataset.sheetRising;
  }, [rising]);
  useEffect(() => () => void delete document.documentElement.dataset.sheetRising, []);

  useEffect(() => {
    if (request) setSnap(request.snap);
  }, [request?.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  // 접거나 처음 높이로 돌아오면 안쪽 스크롤을 맨 위로
  useEffect(() => {
    if (snap !== 'expanded' && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [snap]);

  const toggle = useCallback(() => setSnap((s) => (s === 'expanded' ? 'default' : 'expanded')), []);

  // 접힘·처음 높이: 패널 어디를 끌어도 움직임 / 펼침: 손잡이로만 (안쪽은 스크롤)
  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as Element).closest('.home-sheet-floating')) return; // 위치 버튼은 누르기만
    const inBody = bodyRef.current?.contains(e.target as Node);
    if (snap === 'expanded' && inBody) return;
    drag.current = { startY: e.clientY, startH: height, lastY: e.clientY, lastT: e.timeStamp, v: 0, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId); // 움직이기 시작한 뒤에만 잡는다 (안쪽 링크 누르기는 그대로)
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = (e.clientY - d.lastY) / dt; // px/ms, 아래로 +
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragH(Math.min(H.expanded + 12, Math.max(0, d.startH - dy)));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || !d.moved) return;
    const h = d.startH - (e.clientY - d.startY);
    // 빠르게 튕기면 그 방향 다음 칸으로, 아니면 가장 가까운 칸으로
    const order: SheetSnap[] = ['collapsed', 'default', 'expanded'];
    let next: SheetSnap;
    if (Math.abs(d.v) > 0.5) {
      const cur = order.indexOf(snap);
      next = order[Math.min(2, Math.max(0, cur + (d.v < 0 ? 1 : -1)))];
      // 끌어서 이미 다음 칸을 넘었으면 그 너머 칸도 고려
      if (d.v < 0 && h > H.default + 40) next = 'expanded';
      if (d.v > 0 && h < H.default - 40) next = 'collapsed';
    } else {
      next = order.reduce((best, s) => (Math.abs(H[s] - h) < Math.abs(H[best] - h) ? s : best), 'default' as SheetSnap);
    }
    setSnap(next);
    setDragH(null);
  };

  return (
    <section
      className={`home-sheet home-sheet--${snap}${dragH != null ? ' home-sheet--dragging' : ''}`}
      style={{ height }}
      aria-label="내 기억 패널"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {floating && <div className="home-sheet-floating">{floating}</div>}
      <div className="home-sheet-grip" aria-hidden={hidden || undefined}>
        <button
          className="home-sheet-handle"
          onClick={toggle}
          aria-label={snap === 'expanded' ? '패널 접기' : '패널 펼치기'}
          aria-expanded={snap === 'expanded'}
        />
      </div>
      <div className="home-sheet-body" ref={bodyRef} aria-hidden={hidden || undefined} inert={hidden || undefined}>
        {children}
      </div>
    </section>
  );
}
