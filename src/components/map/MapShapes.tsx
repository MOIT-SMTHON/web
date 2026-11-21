/** 지도 위 도형·오버레이를 React처럼 선언적으로 쓰기 위한 얇은 래퍼 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { LatLng } from '../../location/types';
import { toKakao, useKakaoMapInstance } from './KakaoMap';

interface CircleProps {
  center: LatLng;
  radius: number;
  fillColor: string;
  fillOpacity: number;
  strokeColor?: string;
  strokeOpacity?: number;
  strokeWeight?: number;
  strokeStyle?: 'solid' | 'dash' | 'shortdash';
  zIndex?: number;
}

export function MapCircle({ center, radius, fillColor, fillOpacity, strokeColor, strokeOpacity = 0.6, strokeWeight = 1, strokeStyle = 'solid', zIndex = 0 }: CircleProps) {
  const map = useKakaoMapInstance();
  const circle = useRef<kakao.maps.Circle | null>(null);

  useEffect(() => {
    if (!map) return;
    const c = new kakao.maps.Circle({ center: toKakao(center), radius, map, zIndex });
    circle.current = c;
    return () => c.setMap(null);
    // 생성은 한 번, 값은 아래 effect에서 갱신
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    const c = circle.current;
    if (!c) return;
    // setOptions는 위치·반경을 바꾸지 않으므로 따로 지정
    c.setPosition(toKakao(center));
    c.setRadius(radius);
    c.setOptions({
      fillColor,
      fillOpacity,
      strokeColor: strokeColor ?? fillColor,
      strokeOpacity,
      strokeWeight,
      strokeStyle,
    });
  }, [center.lat, center.lng, radius, fillColor, fillOpacity, strokeColor, strokeOpacity, strokeWeight, strokeStyle]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

interface OverlayProps {
  position: LatLng;
  children: ReactNode;
  zIndex?: number;
  /** 0~1, 기본은 가운데 */
  xAnchor?: number;
  yAnchor?: number;
}

/** 카카오 CustomOverlay 안에 React 컴포넌트(예: CapsuleIcon)를 그대로 그린다 */
export function MapOverlay({ position, children, zIndex = 1, xAnchor = 0.5, yAnchor = 0.5 }: OverlayProps) {
  const map = useKakaoMapInstance();
  const el = useMemo(() => {
    const d = document.createElement('div');
    d.className = 'kmap-overlay';
    return d;
  }, []);
  const overlay = useRef<kakao.maps.CustomOverlay | null>(null);

  useEffect(() => {
    if (!map) return;
    const o = new kakao.maps.CustomOverlay({ content: el, position: toKakao(position), map, zIndex, xAnchor, yAnchor, clickable: true });
    overlay.current = o;
    return () => o.setMap(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, el, xAnchor, yAnchor]);

  useEffect(() => {
    overlay.current?.setPosition(toKakao(position));
  }, [position.lat, position.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    overlay.current?.setZIndex(zIndex);
  }, [zIndex]);

  return createPortal(children, el);
}

interface MarkerProps {
  position: LatLng;
  draggable?: boolean;
  onDragEnd?(p: LatLng): void;
}

/** 기본 카카오 마커 (묻기 화면의 핀) */
export function MapMarker({ position, draggable = false, onDragEnd }: MarkerProps) {
  const map = useKakaoMapInstance();
  const marker = useRef<kakao.maps.Marker | null>(null);
  const cb = useRef(onDragEnd);
  cb.current = onDragEnd;

  useEffect(() => {
    if (!map) return;
    const m = new kakao.maps.Marker({ position: toKakao(position), map, draggable, zIndex: 5 });
    const h = () => {
      const p = m.getPosition();
      cb.current?.({ lat: p.getLat(), lng: p.getLng() });
    };
    kakao.maps.event.addListener(m, 'dragend', h);
    marker.current = m;
    return () => {
      kakao.maps.event.removeListener(m, 'dragend', h);
      m.setMap(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    marker.current?.setPosition(toKakao(position));
  }, [position.lat, position.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    marker.current?.setDraggable(draggable);
  }, [draggable]);

  return null;
}

/** 지도 이벤트를 구독하는 훅 */
export function useMapEvent(type: string, handler: () => void) {
  const map = useKakaoMapInstance();
  const h = useRef(handler);
  h.current = handler;
  useEffect(() => {
    if (!map) return;
    const fn = () => h.current();
    kakao.maps.event.addListener(map, type, fn);
    return () => kakao.maps.event.removeListener(map, type, fn);
  }, [map, type]);
}
