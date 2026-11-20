/**
 * 묻을 위치 고르기: 현재 위치 / 지도에서 핀 / 카카오 장소 검색.
 * 현재 위치 기준 500m 원을 보여주고, 원 밖은 고를 수 없다.
 */
import { useState, type FormEvent } from 'react';
import { KakaoMap, toKakao } from '../../components/map/KakaoMap';
import { MapCircle, MapMarker, MapOverlay } from '../../components/map/MapShapes';
import { MyLocationDot } from '../../components/map/MyLocationDot';
import { cssNum, cssVar, loadKakao } from '../../kakao/loadKakao';
import { distanceM, formatDistance } from '../../lib/geo';
import { BURY_PICK_RADIUS_M } from '../../lib/stages';
import type { BuryForm, LocationMode, PickedPlace } from './useBuryForm';

const MODES: { key: LocationMode; label: string }[] = [
  { key: 'CURRENT', label: '현재 위치' },
  { key: 'PIN', label: '지도에서 핀' },
  { key: 'PLACE', label: '장소 검색' },
];

interface SearchResult extends PickedPlace {
  distance: number;
  category: string;
}

export function LocationPicker({ f }: { f: BuryForm }) {
  const [map, setMap] = useState<kakao.maps.Map | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const buryColor = cssVar('--ring-bury-color', '#1f9d61');

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim() || !f.me) return;
    setSearching(true);
    setSearchError(null);
    try {
      const k = await loadKakao();
      const places = new k.maps.services.Places();
      const me = f.me;
      const data = await new Promise<kakao.maps.services.PlaceResult[]>((resolve, reject) =>
        places.keywordSearch(
          q.trim(),
          (d, status) => {
            if (status === k.maps.services.Status.OK) resolve(d);
            else if (status === k.maps.services.Status.ZERO_RESULT) resolve([]);
            else reject(new Error('장소 검색에 실패했어요'));
          },
          { location: toKakao(me), radius: 2000, sort: k.maps.services.SortBy.DISTANCE },
        ),
      );
      setResults(
        data.map((p) => {
          const position = { lat: Number(p.y), lng: Number(p.x) };
          return {
            id: p.id,
            name: p.place_name,
            address: p.road_address_name || p.address_name,
            category: p.category_name.split(' > ').pop() ?? '',
            position,
            distance: distanceM(me, position),
          };
        }),
      );
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const choosePlace = (p: SearchResult) => {
    f.setPlace({ id: p.id, name: p.name, address: p.address, position: p.position });
    map?.panTo(toKakao(p.position));
  };

  return (
    <section className="stack">
      <span className="label">묻을 위치</span>
      <div className="segmented" role="tablist">
        {MODES.map((m) => (
          <button key={m.key} type="button" aria-pressed={f.mode === m.key} onClick={() => f.setMode(m.key)}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="bury-map">
        {f.me ? (
          <KakaoMap
            initialCenter={f.me}
            initialLevel={5}
            onReady={setMap}
            onClick={(p) => {
              if (f.mode === 'PIN') f.setPin(p);
            }}
          >
            <MapCircle center={f.me} radius={BURY_PICK_RADIUS_M} fillColor={buryColor} fillOpacity={cssNum('--ring-bury-opacity', 0.08)} strokeOpacity={0.7} strokeStyle="dash" />
            <MapOverlay position={f.me} zIndex={3}>
              <MyLocationDot source={f.loc.source} />
            </MapOverlay>
            {f.mode !== 'CURRENT' && f.target && <MapMarker position={f.target} draggable={f.mode === 'PIN'} onDragEnd={f.setPin} />}
            {f.mode === 'PLACE' &&
              results
                ?.filter((r) => r.id !== f.place?.id)
                .map((r) => (
                  <MapOverlay key={r.id} position={r.position} zIndex={2}>
                    <button type="button" className={`place-dot${r.distance > BURY_PICK_RADIUS_M ? ' place-dot--far' : ''}`} onClick={() => r.distance <= BURY_PICK_RADIUS_M && choosePlace(r)} aria-label={r.name} />
                  </MapOverlay>
                ))}
          </KakaoMap>
        ) : (
          <div className="state-box">내 위치를 찾는 중…</div>
        )}
      </div>

      {f.mode === 'CURRENT' && <p className="hint">지금 있는 자리에 묻어요{f.loc.source === 'demo' ? ' (데모 가상 위치)' : ''}.</p>}
      {f.mode === 'PIN' && (
        <p className={f.tooFar ? 'error-text' : 'hint'}>
          {f.pin
            ? `현재 위치에서 ${formatDistance(f.targetDistance ?? 0)}${f.tooFar ? ' — 500m 원 안으로 옮겨 주세요' : ''}. 핀을 끌어서 옮길 수 있어요`
            : '초록 원(500m) 안을 눌러 묻을 곳을 정하세요'}
        </p>
      )}
      {f.mode === 'PLACE' && (
        <div className="stack">
          <form className="row" onSubmit={search}>
            <input className="input" placeholder="가게·장소 이름" value={q} onChange={(e) => setQ(e.target.value)} aria-label="장소 검색어" />
            <button className="btn" disabled={!q.trim() || searching || !f.me}>
              검색
            </button>
          </form>
          {searchError && <p className="error-text">{searchError}</p>}
          {f.place && (
            <div className="card place-picked">
              <strong>{f.place.name}</strong>
              <span className="hint">
                {f.place.address} · {formatDistance(f.targetDistance ?? 0)}
              </span>
            </div>
          )}
          {results && results.length === 0 && <p className="hint">검색 결과가 없어요</p>}
          {results && results.length > 0 && (
            <ul className="list place-results">
              {results.map((r) => {
                const far = r.distance > BURY_PICK_RADIUS_M;
                return (
                  <li key={r.id}>
                    <button type="button" className="place-row" disabled={far} aria-pressed={f.place?.id === r.id} onClick={() => choosePlace(r)}>
                      <span className="grow">
                        <strong>{r.name}</strong>
                        <span className="hint">
                          {r.category} · {r.address}
                        </span>
                      </span>
                      <span className={far ? 'hint' : 'chip'}>{far ? '500m 밖' : formatDistance(r.distance)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
