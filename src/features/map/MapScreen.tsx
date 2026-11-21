/** 메인 지도 화면 그리기. 데이터는 useMapPage가 준다. */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { EdgeArrows, type EdgeTarget } from '../../components/map/EdgeArrows';
import { KakaoMap, toKakao } from '../../components/map/KakaoMap';
import { MapCircle, MapOverlay } from '../../components/map/MapShapes';
import { MyLocationDot } from '../../components/map/MyLocationDot';
import { cssNum, cssVar } from '../../kakao/loadKakao';
import { moveToward } from '../../lib/geo';
import { DISCOVER_RADIUS_M, OPEN_RADIUS_M, REVEAL_RADIUS_M } from '../../lib/stages';
import type { LatLng } from '../../location/types';
import { isDiscovering } from './useMapCapsules';
import { useMapPage } from './useMapPage';
import { CapsuleLayer } from './CapsuleLayer';
import { NavSheet } from './NavSheet';
import './map-screen.css';

const FALLBACK_CENTER: LatLng = { lat: 37.5665, lng: 126.978 }; // 서울시청 (위치를 아직 모를 때만)

export function MapScreen() {
  const m = useMapPage();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [follow, setFollow] = useState(true);
  const [demoHint, setDemoHint] = useState(false);
  // 지도를 덮는 상단 바·하단 시트 높이 (가장자리 화살표가 그 밑에 숨지 않게)
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState({ top: 0, bottom: 0 });
  useEffect(() => {
    const ro = new ResizeObserver(() =>
      setInsets({
        top: (topRef.current?.getBoundingClientRect().bottom ?? 0) + 4,
        bottom: bottomRef.current?.getBoundingClientRect().height ?? 0,
      }),
    );
    if (topRef.current) ro.observe(topRef.current);
    if (bottomRef.current) ro.observe(bottomRef.current);
    return () => ro.disconnect();
  }, []);

  // 내 위치 따라가기
  useEffect(() => {
    if (follow && m.me && mapRef.current) mapRef.current.panTo(toKakao(m.me));
  }, [follow, m.me?.lat, m.me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // 특정 캡슐로 지도 이동 (?focus=id — 묻기 직후, 목록, 앱 알림의 openCapsule)
  const focusCapsule = (id: number) => {
    m.select(id);
    const c = m.capsules.find((x) => x.id === id);
    if (c && mapRef.current) {
      setFollow(false);
      mapRef.current.panTo(toKakao(c.anchor));
    }
  };
  const focusParam = params.get('focus');
  useEffect(() => {
    if (!focusParam) return;
    const id = Number(focusParam);
    if (mapReady && m.capsules.some((c) => c.id === id)) {
      focusCapsule(id);
      params.delete('focus');
      setParams(params, { replace: true });
    } else {
      m.select(id); // 데이터가 오면 아래에서 선택 상태로 보임
    }
  }, [focusParam, m.capsules.length, mapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const ringColor = cssVar('--ring-color', '#5b4cdb');
  const ringStroke = cssNum('--ring-stroke-opacity', 0.5);

  const focus = m.selected ?? m.target;
  const edgeTargets: EdgeTarget[] = m.capsules.filter(isDiscovering).map((c) => ({
    id: c.id,
    position: c.anchor,
    distance: c.distance ?? 0,
    tone: c.state === 'openable' ? 'openable' : c.state === 'locked' ? 'locked' : 'fog',
    onClick: () => focusCapsule(c.id),
  }));

  const isDemo = m.loc.source === 'demo';

  return (
    <div className="map-screen">
      <KakaoMap
        initialCenter={m.me ?? FALLBACK_CENTER}
        initialLevel={4}
        onReady={(map) => {
          mapRef.current = map;
          setMapReady(true);
        }}
        onDragStart={() => setFollow(false)}
        onLongPress={
          m.loc.demo.allowed
            ? (p) => {
                m.loc.demo.moveTo(p);
                setDemoHint(false);
              }
            : undefined
        }
        overlayUi={
          <>
            <div className="map-top">
              <div className="map-top-row" ref={topRef}>
                {m.loc.demo.enabled ? (
                  <div className="demo-bar">
                    <span>
                      <strong>데모 모드</strong> · 지도를 길게 눌러 이동
                    </span>
                    {m.loc.demo.position && (
                      <button className="btn btn-sm" onClick={() => m.loc.demo.reset()}>
                        실제 위치
                      </button>
                    )}
                    <button className="btn btn-sm" onClick={() => m.loc.demo.setEnabled(false)}>
                      끄기
                    </button>
                  </div>
                ) : m.loc.demo.allowed ? (
                  <button className="btn btn-sm map-chip" onClick={() => setDemoHint((v) => !v)}>
                    데모
                  </button>
                ) : (
                  <span />
                )}
                <div className="row">
                  <Link className="btn btn-sm map-chip" to="/friends">
                    친구
                  </Link>
                  <Link className="btn btn-sm map-chip" to="/me">
                    내 정보
                  </Link>
                </div>
              </div>
              {m.alert && (
                <button
                  key={m.alert.key}
                  className={`stage-banner stage-banner--${m.alert.tone}`}
                  onClick={() => {
                    if (m.alert?.capsuleId) focusCapsule(m.alert.capsuleId);
                    m.dismissAlert();
                  }}
                  role="status"
                >
                  <CapsuleIcon state={m.alert.tone === 'openable' ? 'openable' : m.alert.tone === 'locked' ? 'locked' : 'fog'} size={28} />
                  <span>{m.alert.message}</span>
                </button>
              )}
            </div>
            {demoHint && !m.loc.demo.enabled && (
              <div className="demo-hint" role="note">
                지도를 길게 누르면(PC는 오른쪽 클릭) 그 자리를 가상 위치로 쓰는 데모 모드가 켜져요.
                <button className="btn btn-sm" onClick={() => { m.loc.demo.setEnabled(true); setDemoHint(false); }}>
                  데모 모드 켜기
                </button>
              </div>
            )}
            <div className="map-bottom" ref={bottomRef}>
              <div className="map-fabs">
                <button
                  className={`btn map-fab${follow ? ' map-fab--on' : ''}`}
                  onClick={() => {
                    setFollow(true);
                    if (m.me && mapRef.current) mapRef.current.panTo(toKakao(m.me));
                  }}
                  aria-label="내 위치로"
                >
                  ◎ 내 위치
                </button>
                <button className="btn btn-primary map-fab" onClick={() => navigate('/capsules/new')}>
                  ＋ 묻기
                </button>
              </div>
              <NavSheet
                status={m.loc.status}
                accuracy={m.loc.coords?.accuracy ?? null}
                isDemo={isDemo}
                demoAllowed={m.loc.demo.allowed}
                focus={focus}
                focusIsSelection={!!m.selected}
                nearestDistance={m.nearestDistance}
                error={m.nearbyError ? m.nearbyError.message : m.knownError ? m.knownError.message : null}
                onOpen={(id) => navigate(`/capsules/${id}`)}
                onClearSelection={() => m.select(null)}
                onRetryLocation={() => m.loc.retry()}
                onStepToward={
                  focus && m.me
                    ? () => {
                        setFollow(true);
                        m.loc.demo.moveTo(moveToward(m.me!, focus.anchor, 50));
                      }
                    : undefined
                }
              />
            </div>
          </>
        }
      >
        {m.me && (
          <>
            <MapCircle center={m.me} radius={DISCOVER_RADIUS_M} fillColor={ringColor} fillOpacity={cssNum('--ring-400-opacity', 0.05)} strokeOpacity={ringStroke} strokeStyle="dash" zIndex={0} />
            <MapCircle center={m.me} radius={REVEAL_RADIUS_M} fillColor={ringColor} fillOpacity={cssNum('--ring-200-opacity', 0.09)} strokeOpacity={ringStroke} strokeStyle="dash" zIndex={0} />
            <MapCircle center={m.me} radius={OPEN_RADIUS_M} fillColor={ringColor} fillOpacity={cssNum('--ring-100-opacity', 0.15)} strokeOpacity={ringStroke} zIndex={0} />
            <MapOverlay position={m.me} zIndex={20}>
              <MyLocationDot source={m.loc.source} />
            </MapOverlay>
          </>
        )}
        <CapsuleLayer capsules={m.capsules} selectedId={m.selected?.id ?? null} onSelect={(id) => m.select(id)} />
        <EdgeArrows targets={edgeTargets} insetTop={insets.top} insetBottom={insets.bottom} />
      </KakaoMap>
    </div>
  );
}
