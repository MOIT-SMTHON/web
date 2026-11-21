/** 웹 푸시 켜기·끄기 (친구가 새 추억을 묻었을 때, 친구가 내 추억을 열었을 때) */
import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, pushSupport } from '../../lib/push';

export function PushToggle() {
  const support = pushSupport();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (support !== 'ok') return;
    void currentSubscription().then((s) => setOn(!!s && Notification.permission === 'granted'));
  }, [support]);

  if (support === 'inApp') return null; // 안드로이드 앱은 앱 알림을 쓴다

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      if (on) {
        await disablePush();
        setOn(false);
      } else {
        await enablePush();
        setOn(true);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="row-between">
        <div className="stack" style={{ gap: 0 }}>
          <strong>알림</strong>
          <span className="hint">친구가 새 추억을 묻거나 내 추억을 열면 알려드려요</span>
        </div>
        {support === 'ok' && (
          <button className="btn btn-sm" aria-pressed={!!on} disabled={busy || on === null} onClick={() => void toggle()}>
            {busy ? '…' : on ? '끄기' : '켜기'}
          </button>
        )}
      </div>
      {support === 'needsInstall' && <p className="hint">아이폰은 Safari 공유 버튼 › "홈 화면에 추가"로 설치한 앱에서 알림을 켤 수 있어요.</p>}
      {support === 'unsupported' && <p className="hint">이 브라우저는 알림을 지원하지 않아요.</p>}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
