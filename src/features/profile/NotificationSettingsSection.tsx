/** 알림 받을 일 켜기·끄기 (계정 단위, 기본 모두 켜짐). 기기의 푸시 구독(PushToggle)과는 별개 */
import { useState } from 'react';
import { meApi } from '../../api/endpoints';
import type { NotificationSettings } from '../../api/types';
import { useQuery } from '../../lib/useQuery';

const ITEMS: { key: keyof NotificationSettings; label: string }[] = [
  { key: 'follow', label: '누가 나를 팔로우했을 때' },
  { key: 'buried', label: '친구가 새 추억을 묻었을 때' },
  { key: 'opened', label: '친구가 내 추억을 열었을 때' },
];

export function NotificationSettingsSection() {
  const s = useQuery(() => meApi.notificationSettings(), []);
  const [busy, setBusy] = useState<keyof NotificationSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (key: keyof NotificationSettings) => {
    const prev = s.data;
    if (!prev) return;
    setBusy(key);
    setError(null);
    s.setData(() => ({ ...prev, [key]: !prev[key] })); // 바로 반영, 실패하면 되돌린다
    try {
      const next = await meApi.updateNotificationSettings({ [key]: !prev[key] });
      s.setData(() => next);
    } catch (e) {
      s.setData(() => prev);
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack">
      <div className="stack" style={{ gap: 0 }}>
        <strong>알림 받을 일</strong>
        <span className="hint">내 계정의 모든 기기에 똑같이 적용돼요</span>
      </div>
      {s.error ? (
        <p className="error-text">
          알림 설정을 불러오지 못했어요.{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => void s.reload()}>
            다시 시도
          </button>
        </p>
      ) : (
        <ul className="list">
          {ITEMS.map(({ key, label }) => {
            const on = s.data?.[key];
            return (
              <li key={key} className="row-between">
                <span id={`noti-${key}`}>{label}</span>
                <button
                  type="button"
                  role="switch"
                  className="switch"
                  aria-checked={!!on}
                  aria-labelledby={`noti-${key}`}
                  disabled={!s.data || busy === key}
                  onClick={() => void toggle(key)}
                />
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
