/** 권한 안내: 위치·알림·카메라/마이크가 왜 필요한지 설명하고 요청 */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { isInApp } from '../../native/bridge';
import { useLocation } from '../../location/LocationProvider';
import { peekReturnTo } from '../../lib/returnTo';
import { enablePush, pushSupport } from '../../lib/push';
import { isIOS, isStandalone, locationPermissionHelp } from '../../lib/platform';
import { orientationNeedsPermission, requestOrientationPermission, savedOrientationPermission } from '../../location/heading';

type PermState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export function PermissionsPage() {
  const navigate = useNavigate();
  const loc = useLocation();
  const [notif, setNotif] = useState<PermState>(() =>
    !('Notification' in window) ? 'unsupported' : Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'unknown',
  );
  const [media, setMedia] = useState<PermState>('unknown');
  const [notifError, setNotifError] = useState<string | null>(null);
  // 방향: 아이폰만 사용자가 눌러 허용해야 한다 (크롬도 requestPermission이 있지만 묻지 않고 허용됨)
  const showCompass = isIOS() && orientationNeedsPermission() && !isInApp();
  const [compass, setCompass] = useState<PermState>(() => {
    const p = savedOrientationPermission();
    return p === 'unknown' ? 'unknown' : p;
  });

  const locState: PermState = loc.status === 'ok' ? 'granted' : loc.status === 'denied' ? 'denied' : 'unknown';

  const askMedia = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      s.getTracks().forEach((t) => t.stop());
      setMedia('granted');
    } catch {
      setMedia('denied');
    }
  };

  const badge = (s: PermState) => (s === 'granted' ? '✓ 허용됨' : s === 'denied' ? '✕ 거부됨' : s === 'unsupported' ? '지원 안 함' : '');

  return (
    <main className="page">
      <header className="page-header">
        <h1>시작하기 전에</h1>
      </header>
      <section className="card">
        <div className="row-between">
          <strong>📍 위치</strong>
          <span className="hint">{badge(locState)}</span>
        </div>
        <p className="muted">
          친구의 추억에 가까워졌는지 알려면 내 위치가 필요해요. 추억을 묻을 때도 지금 있는 곳 근처에만 묻을 수 있어요.
          {isInApp() && ' 앱을 꺼둬도 알림을 받으려면 설정에서 위치를 "항상 허용"으로 바꿔 주세요.'}
        </p>
        {!isInApp() && <p className="hint">{locationPermissionHelp()}</p>}
        {locState !== 'granted' && (
          <button className="btn btn-sm" onClick={() => loc.retry()}>
            위치 허용하기
          </button>
        )}
      </section>
      <section className="card">
        <div className="row-between">
          <strong>🔔 알림</strong>
          <span className="hint">{badge(notif)}</span>
        </div>
        <p className="muted">
          누가 나를 팔로우하거나 친구가 내 추억을 열면 알려 드려요.
          {isInApp() && ' 앱에서는 근처에서 추억이 발견될 때도 알려 드려요.'}
        </p>
        {notifError && <p className="hint">{notifError}</p>}
        {notif === 'unsupported' && isIOS() && !isStandalone() && (
          <p className="hint">아이폰은 Safari 공유 버튼 › "홈 화면에 추가"로 설치한 앱에서만 알림을 쓸 수 있어요.</p>
        )}
        {notif === 'unknown' && (
          <button
            className="btn btn-sm"
            onClick={async () => {
              setNotifError(null);
              if (pushSupport() === 'ok') {
                // 권한 + 웹 푸시 구독까지 (서버에 알림 설정이 없거나 개발 서버면 권한만 받고 안내)
                try {
                  await enablePush();
                } catch (e) {
                  setNotifError((e as Error).message);
                }
                setNotif(Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'unknown');
              } else {
                setNotif((await Notification.requestPermission()) === 'granted' ? 'granted' : 'denied');
              }
            }}
          >
            알림 허용하기
          </button>
        )}
      </section>
      <section className="card">
        <div className="row-between">
          <strong>📷 카메라 · 🎙 마이크</strong>
          <span className="hint">{badge(media)}</span>
        </div>
        <p className="muted">추억에 사진·동영상을 찍어 담거나 음성을 녹음할 때만 써요. 나중에 필요할 때 허용해도 돼요.</p>
        {media === 'unknown' && (
          <button className="btn btn-sm" onClick={askMedia}>
            카메라·마이크 허용하기
          </button>
        )}
      </section>
      {showCompass && (
        <section className="card">
          <div className="row-between">
            <strong>🧭 방향</strong>
            <span className="hint">{badge(compass)}</span>
          </div>
          <p className="muted">지도에서 내가 어느 쪽을 보고 있는지 보여 줘요. 방향 값은 이 기기에서만 쓰고 어디에도 보내지 않아요.</p>
          {compass !== 'granted' && (
            <button className="btn btn-sm" onClick={async () => setCompass(await requestOrientationPermission())}>
              방향 허용하기
            </button>
          )}
          {compass === 'denied' && <p className="hint">설정 › Safari › 동작 및 방향 접근을 켠 뒤 다시 눌러 주세요.</p>}
        </section>
      )}
      <button className="btn btn-primary btn-block" onClick={() => navigate(peekReturnTo(), { replace: true })}>
        지도로 가기
      </button>
    </main>
  );
}
