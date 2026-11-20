/** 카카오맵 JS SDK 중 이 앱이 쓰는 부분만 선언 */
declare namespace kakao.maps {
  function load(cb: () => void): void;

  class LatLng {
    constructor(lat: number, lng: number);
    getLat(): number;
    getLng(): number;
  }
  class LatLngBounds {
    constructor(sw?: LatLng, ne?: LatLng);
    contain(latlng: LatLng): boolean;
    extend(latlng: LatLng): void;
    getSouthWest(): LatLng;
    getNorthEast(): LatLng;
  }
  class Point {
    constructor(x: number, y: number);
    x: number;
    y: number;
  }
  interface MapProjection {
    containerPointFromCoords(latlng: LatLng): Point;
    coordsFromContainerPoint(point: Point): LatLng;
  }
  interface MapOptions {
    center: LatLng;
    level?: number;
    draggable?: boolean;
  }
  class Map {
    constructor(container: HTMLElement, options: MapOptions);
    setCenter(latlng: LatLng): void;
    getCenter(): LatLng;
    panTo(latlng: LatLng): void;
    setLevel(level: number, options?: { animate?: boolean | { duration: number }; anchor?: LatLng }): void;
    getLevel(): number;
    getBounds(): LatLngBounds;
    setBounds(bounds: LatLngBounds, paddingTop?: number, paddingRight?: number, paddingBottom?: number, paddingLeft?: number): void;
    getProjection(): MapProjection;
    relayout(): void;
    setDraggable(d: boolean): void;
  }
  interface CircleOptions {
    center: LatLng;
    radius: number;
    strokeWeight?: number;
    strokeColor?: string;
    strokeOpacity?: number;
    strokeStyle?: string;
    fillColor?: string;
    fillOpacity?: number;
    zIndex?: number;
    map?: Map | null;
  }
  class Circle {
    constructor(options: CircleOptions);
    setMap(map: Map | null): void;
    setPosition(latlng: LatLng): void;
    setRadius(r: number): void;
    setOptions(options: Partial<CircleOptions>): void;
    setZIndex(z: number): void;
  }
  interface CustomOverlayOptions {
    content: HTMLElement | string;
    position: LatLng;
    map?: Map | null;
    xAnchor?: number;
    yAnchor?: number;
    zIndex?: number;
    clickable?: boolean;
  }
  class CustomOverlay {
    constructor(options: CustomOverlayOptions);
    setMap(map: Map | null): void;
    setPosition(latlng: LatLng): void;
    setZIndex(z: number): void;
  }
  interface MarkerOptions {
    position: LatLng;
    map?: Map | null;
    draggable?: boolean;
    zIndex?: number;
  }
  class Marker {
    constructor(options: MarkerOptions);
    setMap(map: Map | null): void;
    setPosition(latlng: LatLng): void;
    getPosition(): LatLng;
    setDraggable(d: boolean): void;
  }
  namespace event {
    function addListener(target: object, type: string, handler: (...args: any[]) => void): void;
    function removeListener(target: object, type: string, handler: (...args: any[]) => void): void;
  }
  interface MouseEvent {
    latLng: LatLng;
    point: Point;
  }
  namespace services {
    enum Status {
      OK = 'OK',
      ZERO_RESULT = 'ZERO_RESULT',
      ERROR = 'ERROR',
    }
    enum SortBy {
      ACCURACY = 'accuracy',
      DISTANCE = 'distance',
    }
    interface PlaceResult {
      id: string;
      place_name: string;
      category_name: string;
      address_name: string;
      road_address_name: string;
      x: string;
      y: string;
      distance: string;
    }
    class Places {
      constructor();
      keywordSearch(
        keyword: string,
        callback: (data: PlaceResult[], status: Status, pagination: unknown) => void,
        options?: { location?: LatLng; radius?: number; sort?: SortBy; size?: number; page?: number },
      ): void;
    }
  }
}

interface Window {
  kakao?: typeof kakao;
}
