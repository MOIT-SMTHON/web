/** 메인 지도 화면 그리기. 데이터는 useMapPage가 준다. */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { EdgeArrows, type EdgeTarget } from '../../components/map/EdgeArrows';
import { KakaoMap, toKakao } from '../../components/map/KakaoMap';
import { MapOverlay } from '../../components/map/MapShapes';
import { MyLocationDot } from '../../components/map/MyLocationDot';
import { Avatar } from '../../components/user/Avatar';
import { useAuth } from '../../auth/AuthProvider';
import { moveToward } from '../../lib/geo';
import { REVEAL_RADIUS_M } from '../../lib/stages';
import type { LatLng } from '../../location/types';
import type { MapCapsule } from './useMapCapsules';
import { useMapPage } from './useMapPage';
import { CapsuleLayer } from './CapsuleLayer';
import { NavSheet } from './NavSheet';
import { TargetRings } from './TargetRings';
import './map-screen.css';
import { useNewFollowerCount } from '../friends/useNewFollowerCount';
import { useHeading } from '../../location/useHeading';

const FALLBACK_CENTER: LatLng = { lat: 37.5665, lng: 126.978 }; // 서울시청 (위치를 아직 모를 때만)

/** 지도에 아이콘으로 보일 캡슐: 내 것·연 것, 열 수 있는 것(모두), 그리고 목표가 안개면 그 "?" */
function visibleOnMap(c: MapCapsule, target: MapCapsule | null): boolean {
  if (c.stage === 'MINE' || c.stage === 'OPENED' || c.stage === 'OPENABLE') return true;
  return c.stage === 'FOG' && c.id === target?.id;
}

/** 원이 화면에 다 들어오게 잡을 반경 */
function areaRadius(c: MapCapsule): number {
  if (c.stage === 'FOG') return c.fog?.radius ?? REVEAL_RADIUS_M;
  return c.stage === 'REVEALED' ? REVEAL_RADIUS_M : 120;
}

export function MapScreen() {
  const m = useMapPage();
  const navigate = useNavigate();
  const newFollowers = useNewFollowerCount();
  const { user } = useAuth();
  // 내 방향: 지도 화면이 떠 있는 동안만 센서를 듣는다. 데모 위치일 땐 GPS 이동 방향은 쓰지 않는다
  const heading = useHeading({ active: true, gps: m.loc.source === 'demo' ? null : m.loc.realCoords });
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

  // 내 위치 따라가기 (지도가 위치보다 늦게 준비돼도 준비되는 순간 이동하도록 mapReady 포함)
  useEffect(() => {
    if (follow && m.me && mapRef.current) mapRef.current.panTo(toKakao(m.me));
  }, [follow, mapReady, m.me?.lat, m.me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // 목록에서 고르면: 그 추억을 목표로 + 나와 그 추억의 원이 한 화면에 들어오게
  const pickTarget = (id: number) => {
    m.select(id);
    const c = m.capsules.find((x) => x.id === id);
    const map = mapRef.current;
    if (!c || !map) return;
    setFollow(false);
    const r = areaRadius(c);
    const dLat = r / 111_320;
    const dLng = r / (111_320 * Math.cos((c.anchor.lat * Math.PI) / 180));
    const b = new kakao.maps.LatLngBounds();
    b.extend(toKakao({ lat: c.anchor.lat - dLat, lng: c.anchor.lng - dLng }));
    b.extend(toKakao({ lat: c.anchor.lat + dLat, lng: c.anchor.lng + dLng }));
    if (m.me) b.extend(toKakao(m.me));
    // 목록이 접힌 뒤의 시트 높이로 여백을 잡는다 (펼친 높이로 잡으면 지도가 너무 멀리 축소됨)
    window.setTimeout(() => {
      const top = (topRef.current?.getBoundingClientRect().bottom ?? 0) + 8;
      const bottom = (bottomRef.current?.getBoundingClientRect().height ?? 0) + 8;
      map.setBounds(b, top, 24, bottom, 24);
    }, 60);
  };

  const focus = m.selected ?? m.target;
  const shown = m.capsules.filter((c) => visibleOnMap(c, m.target));
  // 가장자리 화살표: 목표와 열 수 있는 추억만 (나머지는 하단 목록에서)
  const edgeTargets: EdgeTarget[] = m.capsules.filter((c) => c.id === m.target?.id || c.stage === 'OPENABLE').map((c) => ({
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
                {/* 내 프로필 (친구·설정도 여기서). 새 팔로워가 있으면 배지 */}
                <Link className="map-profile" to="/me" aria-label={newFollowers ? `내 프로필, 새 팔로워 ${newFollowers}명` : '내 프로필'}>
                  {user ? <Avatar user={user} size={40} /> : <span className="avatar" style={{ width: 40, height: 40 }} />}
                  {newFollowers > 0 && <span className="count-badge map-profile-badge">{newFollowers > 99 ? '99+' : newFollowers}</span>}
                </Link>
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
                {heading.needsPermission && (
                  // 아이폰: 방향 센서는 사용자가 눌러야 허용을 물을 수 있다
                  <button className="btn btn-sm map-fab map-fab--compass" onClick={() => void heading.requestPermission()}>
                    🧭 방향 켜기
                  </button>
                )}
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
                discovering={m.discovering}
                onPick={pickTarget}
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
        {/* 원은 내 위치가 아니라 목표 추억 기준 */}
        <TargetRings target={m.target} />
        {m.me && (
          <MapOverlay position={m.me} zIndex={20}>
            <MyLocationDot source={m.loc.source} heading={heading.deg} />
          </MapOverlay>
        )}
        <CapsuleLayer capsules={shown} selectedId={focus?.id ?? null} onSelect={(id) => m.select(id)} />
        <EdgeArrows targets={edgeTargets} insetTop={insets.top} insetBottom={insets.bottom} />
      </KakaoMap>
    </div>
  );
}
