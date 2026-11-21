export interface Coords {
  latitude: number;
  longitude: number;
  /** m. 모르면 null */
  accuracy: number | null;
  /** GPS 이동 방향(° 북=0, 시계 방향). 멈춰 있거나 모르면 null/없음. 지도 방향 표시에만 쓰고 서버로 보내지 않는다 */
  heading?: number | null;
  /** m/s. 모르면 null/없음 */
  speed?: number | null;
}

export interface LatLng {
  lat: number;
  lng: number;
}

/** 위치가 어디서 왔는지: 앱(네이티브 postMessage) / 브라우저 geolocation / 데모(가상 위치) */
export type LocationSource = 'app' | 'browser' | 'demo';

export type LocationStatus = 'locating' | 'ok' | 'denied' | 'unavailable';
