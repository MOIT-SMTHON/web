/** 메인 지도 화면 그리기. 데이터는 useMapPage가 준다. */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { meApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { Avatar } from '../../components/user/Avatar';
import { useQuery } from '../../lib/useQuery';
import { ClosedCapsuleArt } from '../auth/CapsuleArt';
import { HomeSheet, type SheetSnap } from './HomeSheet';
import { HOME_TAB_REPRESS } from '../../components/nav/TabBar';
import { MemoryCalendar } from './MemoryCalendar';
import { useNotifications } from '../notifications/useNotifications';
import '../notifications/notifications.css';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { EdgeArrows, type EdgeTarget } from '../../components/map/EdgeArrows';
import { KakaoMap, toKakao } from '../../components/map/KakaoMap';
import { MapOverlay } from '../../components/map/MapShapes';
import { MyLocationDot } from '../../components/map/MyLocationDot';
import { moveToward } from '../../lib/geo';
import { REVEAL_RADIUS_M } from '../../lib/stages';
import type { LatLng } from '../../location/types';
import type { MapCapsule } from './useMapCapsules';
import { useMapPage } from './useMapPage';
import { CapsuleLayer } from './CapsuleLayer';
import { NavSheet } from './NavSheet';
import { ClusterCard } from './ClusterCard';
import { TargetRings } from './TargetRings';
import './map-screen.css';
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
  const { user } = useAuth();
  // 내 방향: 지도 화면이 떠 있는 동안만 센서를 듣는다. 데모 위치일 땐 GPS 이동 방향은 쓰지 않는다
  const heading = useHeading({ active: true, gps: m.loc.source === 'demo' ? null : m.loc.realCoords });
  // 알림 종: 안 읽은 알림이 있으면 주황 점
  const { unreadCount } = useNotifications();
  // 달력: 내가 묻은 추억의 날짜 (실제 데이터)
  const mine = useQuery(() => meApi.capsules(), []);
  const [sheetReq, setSheetReq] = useState<{ snap: SheetSnap; seq: number }>();
  const askSheet = (snap: SheetSnap) => setSheetReq((r) => ({ snap, seq: (r?.seq ?? 0) + 1 }));
  const expandSheet = () => askSheet('expanded');
  const [demoHint, setDemoHint] = useState(false);
  const [params, setParams] = useSearchParams();
  // 홈 탭을 다시 누르면: 패널이 내려가 있으면 올리고, 올라와 있으면 내려 지도만 보이게
  const sheetSnap = useRef<SheetSnap>('default');
  const [sheetState, setSheetState] = useState<SheetSnap>('default');
  useEffect(() => {
    const onRepress = () => askSheet(sheetSnap.current === 'collapsed' ? 'default' : 'collapsed');
    window.addEventListener(HOME_TAB_REPRESS, onRepress);
    return () => window.removeEventListener(HOME_TAB_REPRESS, onRepress);
  }, []);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [follow, setFollow] = useState(true);
  // 지도를 덮는 상단 알림·하단 패널 높이 (가장자리 화살표가 그 밑에 숨지 않게)
  const topRef = useRef<HTMLDivElement>(null);
  const sheetH = useRef(0);
  const popupRef = useRef<HTMLDivElement>(null);
  const popupH = useRef(0);
  const [insets, setInsets] = useState({ top: 0, bottom: 0 });
  const coveredBottom = () => Math.max(sheetH.current, popupH.current);
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const pr = popupRef.current?.getBoundingClientRect();
      popupH.current = pr && pr.height > 0 ? window.innerHeight - pr.top : 0;
      setInsets({ top: (topRef.current?.getBoundingClientRect().bottom ?? 0) + 4, bottom: coveredBottom() });
    });
    if (topRef.current) ro.observe(topRef.current);
    if (popupRef.current) ro.observe(popupRef.current);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
    // 지금 패널 높이만큼 아래 여백을 잡는다
    window.setTimeout(() => {
      const top = (topRef.current?.getBoundingClientRect().bottom ?? 0) + 8;
      map.setBounds(b, top, 24, coveredBottom() + 8, 24);
    }, 60);
  };

  const focus = m.selected ?? m.target;
  // 묶음을 눌렀을 때 보여 줄 추억들 (하나를 고르면 닫힘)
  const [clusterIds, setClusterIds] = useState<number[] | null>(null);
  const clusterItems = clusterIds ? m.capsules.filter((c) => clusterIds.includes(c.id)) : [];
  useEffect(() => {
    if (m.selected) {
      setClusterIds(null);
      askSheet('collapsed');
    }
  }, [m.selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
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
  // 길 안내 카드는 필요할 때만 (따라가는 추억·근처 추억·위치 문제)
  const showNav = !!focus || m.discovering.length > 0 || m.loc.status === 'denied' || m.loc.status === 'unavailable' || !!m.nearbyError || !!m.knownError;
  // 떠 있는 안내 카드: 패널이 내려가 지도가 보일 때만
  const showCluster = clusterItems.length > 1;
  const popupOn = (showNav || showCluster) && sheetState === 'collapsed';
  const navSummary =
    m.loc.status === 'denied'
      ? '위치 권한이 꺼져 있어요'
      : m.loc.status === 'unavailable'
        ? '위치를 찾을 수 없어요'
        : focus?.stage === 'OPENABLE'
          ? '지금 열 수 있는 추억이 있어요'
          : m.discovering.length > 0
            ? `근처에 추억 ${m.discovering.length}개가 있어요`
            : focus
              ? '선택한 추억'
              : '추억 안내';
  const locateBtn = (
    <button
      className={`home-locate${follow ? ' home-locate--on' : ''}`}
      onClick={() => {
        setFollow(true);
        if (m.me && mapRef.current) mapRef.current.panTo(toKakao(m.me));
      }}
      aria-label="내 위치로 이동"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="6.5" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
      </svg>
    </button>
  );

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
            {/* 알림: 화면 오른쪽 맨 위 */}
            <Link className="home-bell" to="/notifications" aria-label={unreadCount ? `알림, 새 알림 ${unreadCount}개` : '알림'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 1.8 6 1.8 6H4.2S6 14 6 9.5Z" />
                <path d="M10 19a2 2 0 0 0 4 0" />
              </svg>
              {unreadCount > 0 && <span className="home-bell-dot" />}
            </Link>
            <div className="map-top" ref={topRef}>
              {/* 데모 모드 · 방향 켜기 (필요할 때만, 알림 종 왼쪽 줄) */}
              {(m.loc.demo.enabled || m.loc.demo.allowed || heading.needsPermission) && (
                <div className="map-top-row">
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
                  ) : null}
                  {heading.needsPermission && (
                    // 아이폰: 방향 센서는 사용자가 눌러야 허용을 물을 수 있다
                    <button className="btn btn-sm map-chip map-fab--compass" onClick={() => void heading.requestPermission()}>
                      🧭 방향 켜기
                    </button>
                  )}
                </div>
              )}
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
            <div className={`nav-popup${popupOn ? ' nav-popup--on' : ''}`} ref={popupRef} aria-hidden={!popupOn || undefined}>
              {popupOn && (
                <>
                  <div className="nav-popup-locate">{locateBtn}</div>
                  {showCluster ? (
                    <ClusterCard items={clusterItems} onPick={(id) => focusCapsule(id)} onClose={() => setClusterIds(null)} />
                  ) : (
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
                  )}
                </>
              )}
            </div>
            <HomeSheet
              request={sheetReq}
              onSnapChange={(s) => {
                sheetSnap.current = s;
                setSheetState(s);
              }}
              onHeightChange={(h) => {
                sheetH.current = h;
                setInsets((v) => ({ ...v, bottom: coveredBottom() }));
              }}
              floating={popupOn ? undefined : locateBtn}
            >
              {/* 1. 사용자 */}
              <div className="home-user">
                {user && <Avatar user={user} size={40} />}
                <div className="home-user-text">
                  <strong>{user?.nickname ?? ''}님의 기억</strong>
                  <span>오늘의 순간도 오래 간직해요</span>
                </div>
                <Link className="home-link" to="/me">
                  내 추억
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                </Link>
              </div>

              {/* 근처 추억·위치 문제가 있으면 한 줄로 알려 주고, 누르면 지도와 안내 카드로 */}
              {showNav && (
                <button className="home-nav-row" onClick={() => askSheet('collapsed')}>
                  <CapsuleIcon state={focus?.state ?? 'fog'} mine={focus?.mine} size={36} />
                  <span className="home-nav-text">
                    <strong>{navSummary}</strong>
                    <span>지도에서 보기</span>
                  </span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                </button>
              )}

              {/* 2. 추억 묻기 */}
              <div className="home-bury">
                <ClosedCapsuleArt className="home-bury-art" />
                <div className="home-bury-text">
                  <strong>오늘의 추억을 남겨볼까요?</strong>
                  <span>사진과 마음을 이곳에 담아두세요</span>
                </div>
                <Link className="btn btn-primary home-bury-btn" to="/capsules/new">
                  <span aria-hidden="true">＋</span> 추억 묻기
                </Link>
              </div>

              {/* 3. 추억을 묻은 날 */}
              <MemoryCalendar capsules={mine.data} loading={mine.loading} error={mine.error} onRetry={() => void mine.reload()} onPickDay={expandSheet} />
            </HomeSheet>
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
        <CapsuleLayer
          capsules={shown}
          selectedId={focus?.id ?? null}
          onSelect={(id) => m.select(id)}
          onCluster={(ids) => {
            setClusterIds(ids);
            askSheet('collapsed');
          }}
        />
        <EdgeArrows targets={edgeTargets} insetTop={insets.top} insetBottom={insets.bottom} />
      </KakaoMap>
    </div>
  );
}
