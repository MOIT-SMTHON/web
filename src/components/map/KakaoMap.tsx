/**
 * 카카오맵 그리기 컴포넌트. 데이터는 모르고, 자식(MapCircle, MapOverlay...)이 context로 지도를 받아 그린다.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { loadKakao } from '../../kakao/loadKakao';
import type { LatLng } from '../../location/types';
import './map.css';

const MapCtx = createContext<kakao.maps.Map | null>(null);
export const useKakaoMapInstance = () => useContext(MapCtx);

const LONG_PRESS_MS = 550;
const MOVE_TOLERANCE_PX = 10;

interface Props {
  initialCenter: LatLng;
  /** 1(가장 가까이) ~ 14. 4 ≈ 400m 원이 화면에 다 들어오는 동네 단위 */
  initialLevel?: number;
  onReady?(map: kakao.maps.Map): void;
  onClick?(p: LatLng): void;
  /** 길게 누르기 (모바일) 또는 오른쪽 클릭 (PC) */
  onLongPress?(p: LatLng): void;
  /** 사용자가 지도를 끌기 시작함 (내 위치 따라가기 멈춤용) */
  onDragStart?(): void;
  className?: string;
  children?: ReactNode;
  /** 지도 위에 띄울 일반 UI (지도 좌표와 무관) */
  overlayUi?: ReactNode;
}

export function KakaoMap({ initialCenter, initialLevel = 4, onReady, onClick, onLongPress, onDragStart, className, children, overlayUi }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<kakao.maps.Map | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handlers = useRef({ onClick, onLongPress, onDragStart, onReady });
  handlers.current = { onClick, onLongPress, onDragStart, onReady };

  useEffect(() => {
    let cancelled = false;
    loadKakao()
      .then((k) => {
        if (cancelled || !ref.current) return;
        const m = new k.maps.Map(ref.current, {
          center: new k.maps.LatLng(initialCenter.lat, initialCenter.lng),
          level: initialLevel,
        });
        k.maps.event.addListener(m, 'click', (e: kakao.maps.MouseEvent) =>
          handlers.current.onClick?.({ lat: e.latLng.getLat(), lng: e.latLng.getLng() }),
        );
        k.maps.event.addListener(m, 'rightclick', (e: kakao.maps.MouseEvent) =>
          handlers.current.onLongPress?.({ lat: e.latLng.getLat(), lng: e.latLng.getLng() }),
        );
        k.maps.event.addListener(m, 'dragstart', () => handlers.current.onDragStart?.());
        setMap(m);
        handlers.current.onReady?.(m);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
    // 지도는 처음 한 번만 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 화면 크기가 바뀌면 relayout
  useEffect(() => {
    if (!map || !ref.current) return;
    const ro = new ResizeObserver(() => map.relayout());
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [map]);

  // 길게 누르기 → 좌표 (카카오맵엔 long-press 이벤트가 없어서 직접 구현)
  useEffect(() => {
    const el = ref.current;
    if (!map || !el) return;
    let timer: number | undefined;
    let start: { x: number; y: number } | null = null;
    const clear = () => {
      if (timer) window.clearTimeout(timer);
      timer = undefined;
      start = null;
    };
    const down = (e: PointerEvent) => {
      if (!handlers.current.onLongPress) return; // 길게 누르기를 쓰지 않는 지도
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.isPrimary) {
        clear(); // 두 손가락(확대) 중엔 취소
        return;
      }
      start = { x: e.clientX, y: e.clientY };
      timer = window.setTimeout(() => {
        if (!start) return;
        const rect = el.getBoundingClientRect();
        const ll = map.getProjection().coordsFromContainerPoint(new kakao.maps.Point(start.x - rect.left, start.y - rect.top));
        navigator.vibrate?.(30);
        handlers.current.onLongPress?.({ lat: ll.getLat(), lng: ll.getLng() });
        clear();
      }, LONG_PRESS_MS);
    };
    const move = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE_PX) clear();
    };
    const ctx = (e: Event) => e.preventDefault();
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move, true);
    el.addEventListener('pointerup', clear, true);
    el.addEventListener('pointercancel', clear, true);
    el.addEventListener('contextmenu', ctx);
    return () => {
      clear();
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move, true);
      el.removeEventListener('pointerup', clear, true);
      el.removeEventListener('pointercancel', clear, true);
      el.removeEventListener('contextmenu', ctx);
    };
  }, [map]);

  return (
    <div className={`kmap ${className ?? ''}`}>
      <div ref={ref} className="kmap-canvas" />
      {error && (
        <div className="kmap-error" role="alert">
          {error}
        </div>
      )}
      {map && <MapCtx.Provider value={map}>{children}</MapCtx.Provider>}
      {overlayUi}
    </div>
  );
}

export const toKakao = (p: LatLng) => new kakao.maps.LatLng(p.lat, p.lng);
