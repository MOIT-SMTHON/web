import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import openGlow from '../../assets/capsule-open-glow.webp';
import openItems from '../../assets/capsule-open-items.webp';
import openStar from '../../assets/capsule-open-star.webp';
import openFull from '../../assets/capsule-open-full.webp';
import { ClosedCapsuleArt } from './CapsuleArt';
import './capsule-intro.css';

/**
 * 로그인 → 지도로 넘어가는 연출.
 *
 * 흐름 (한 화면처럼 이어지게):
 *  1) 로그인 화면의 캡슐이 그 자리에서 화면 가운데로 날아오고, 폼은 사라진다
 *  2) 캡슐이 숨 쉬듯 빛나다 살짝 흔들리고, 뚜껑이 천천히 들린다
 *  3) 빛이 확 번지는 순간 같은 캡슐의 열린 모습으로 이어진다 (빛이 가장 밝을 때 바뀌어서 이음새가 안 보임)
 *  4) 입구 안에서 사진·핀·티켓을 천천히 꺼내 올리듯 떠오르고, 별이 반짝인다
 *  5) 가운데부터 구멍이 넓어지며 아래의 지도가 드러난다
 *
 * 열린 캡슐 그림은 자르지 않고 원본 한 장을 기준으로 쓴다 (src/assets/capsule-open-*.webp, 800×800 같은 좌표):
 *   glow  = 원본 위에 입구 속 빛을 부드럽게 칠한 것 (추억이 아직 안 올라온 상태)
 *   items = 원본에서 사진·핀·티켓만 (빛 위로 떠오름)
 *   star  = 별만
 *   full  = 원본 그대로 (마지막에 덮어서 경계가 남지 않게)
 * 그림이 늦게 뜨면 연출이 깨져 보이므로, 이 파일을 불러올 때 미리 받아 둔다.
 *
 * 로그인 화면은 로그인되면 바로 지도로 넘어가므로(PublicOnly),
 * 연출이 화면을 다 덮을 때까지(phase가 'playing'인 동안) 넘어가기를 잠시 미룬다.
 */

// 연출에 쓰는 그림을 미리 받아 둔다 (로그인 화면에 있는 동안 내려받기 끝)
if (typeof window !== 'undefined') {
  for (const src of [openGlow, openItems, openStar, openFull]) {
    const img = new Image();
    img.src = src;
  }
}

export type IntroPhase =
  | 'idle'
  | 'hold' // 로그인 요청 중: 성공해도 바로 넘어가지 말 것
  | 'playing' // 연출 시작: 아직 로그인 화면이 아래에 보임
  | 'covered'; // 연출이 화면을 덮음: 이제 지도로 넘어가도 됨

let phase: IntroPhase = 'idle';
let fromRect: DOMRect | null = null;
const subs = new Set<() => void>();
function setPhase(p: IntroPhase) {
  phase = p;
  subs.forEach((fn) => fn());
}

export function useIntroPhase() {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    () => phase,
  );
}

/** 로그인 요청 직전에 부른다 (성공해도 연출이 덮을 때까지 화면을 붙잡음) */
export function holdForIntro() {
  setPhase('hold');
}
/** 로그인 실패 시 */
export function cancelIntro() {
  setPhase('idle');
}
/** 로그인 성공 시. rect = 로그인 화면 캡슐의 위치(여기서부터 날아온다) */
export function playCapsuleOpen(rect: DOMRect | null) {
  fromRect = rect;
  setPhase('playing');
}

/* 타임라인(ms) — capsule-intro.css의 animation-delay와 맞춘다 */
const FLY_MS = 900; // 1) 가운데로 날아옴 + 배경이 덮음
const TOTAL_MS = 5900;
const REDUCED_TOTAL_MS = 900;

export function CapsuleOpenIntro() {
  const p = useIntroPhase();
  const active = p === 'playing' || p === 'covered';
  const flyRef = useRef<HTMLDivElement>(null);

  // 1) 로그인 화면의 캡슐 자리 → 무대 위 자리 (FLIP)
  useLayoutEffect(() => {
    if (p !== 'playing') return;
    const el = flyRef.current;
    if (!el || !fromRect || reducedMotion()) return;
    const to = el.getBoundingClientRect();
    const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
    const dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
    const s = fromRect.width / to.width;
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], {
      duration: FLY_MS,
      easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
      fill: 'backwards',
    });
  }, [p]);

  // 타이머는 'playing'이 될 때 한 번만 건다. phase가 'covered'로 바뀔 때 지우면 끝내기 타이머까지 취소돼
  // 다 끝난 뒤에도 투명한 덮개가 남아 첫 터치를 먹는다. 그래서 화면에서 빠질 때만 지운다
  const timers = useRef<number[]>([]);
  useEffect(() => {
    if (p !== 'playing') return;
    const reduced = reducedMotion();
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [
      window.setTimeout(() => setPhase('covered'), reduced ? 0 : FLY_MS),
      window.setTimeout(() => setPhase('idle'), reduced ? REDUCED_TOTAL_MS : TOTAL_MS),
    ];
  }, [p]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  if (!active) return null;

  return (
    <div className="capsule-intro" aria-hidden="true" onClick={() => setPhase('idle')}>
      <div className="intro-bg" />
      <div className="intro-stage">
        <div className="intro-halo" />
        {/* 닫힌 캡슐 (로그인 화면의 그 캡슐) */}
        <div className="intro-fly" ref={flyRef}>
          <ClosedCapsuleArt className="intro-closed" />
        </div>
        {/* 같은 캡슐의 열린 모습 */}
        <div className="intro-open">
          <img className="intro-open-glow" src={openGlow} alt="" draggable={false} />
          <div className="intro-items-clip">
            <img className="intro-items" src={openItems} alt="" draggable={false} />
          </div>
          <img className="intro-star" src={openStar} alt="" draggable={false} />
          <img className="intro-full" src={openFull} alt="" draggable={false} />
        </div>
        <div className="intro-spill" />
      </div>
    </div>
  );
}

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
