export interface Coords {
  latitude: number;
  longitude: number;
  /** m. 모르면 null */
  accuracy: number | null;
}

export interface LatLng {
  lat: number;
  lng: number;
}

/** 위치가 어디서 왔는지: 앱(네이티브 postMessage) / 브라우저 geolocation / 데모(가상 위치) */
export type LocationSource = 'app' | 'browser' | 'demo';

export type LocationStatus = 'locating' | 'ok' | 'denied' | 'unavailable';
