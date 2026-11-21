/** 알림 화면: 나를 팔로우한 사람, 내 추억을 연 친구, 근처에서 발견한 추억 (최근 순) */
import { useEffect } from 'react';
import { Link } from 'react-router';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import { formatRelative } from '../../lib/format';
import { useNotifications, type NotificationItem } from './useNotifications';
import './notifications.css';

const KIND_LABEL: Record<NotificationItem['kind'], string> = {
  follow: '팔로우',
  friend: '친구',
  opened: '추억 열림',
  nearby: '근처 추억',
  openable: '열 수 있음',
};

function Leading({ n }: { n: NotificationItem }) {
  if (n.kind === 'nearby') return <CapsuleIcon state="fog" size={44} />;
  if (n.kind === 'openable') return <CapsuleIcon state="openable" size={44} />;
  return n.user ? <Avatar user={n.user} size={44} /> : <CapsuleIcon state="opened" size={44} />;
}

export function NotificationsPage() {
  const n = useNotifications();

  // 목록을 불러오면 읽음으로 저장 (보는 동안은 새 알림 점이 그대로, 홈의 종 점은 다음부터 사라짐)
  const { saveSeen, data } = n;
  useEffect(() => {
    if (data) saveSeen();
  }, [data, saveSeen]);

  return (
    <main className="page">
      <PageHeader title="알림" />
      {n.loading && !n.data ? (
        <Loading />
      ) : n.error ? (
        <ErrorState error={n.error} onRetry={n.reload} />
      ) : n.items.length === 0 ? (
        <Empty>
          아직 받은 알림이 없어요.
          <span className="hint">친구가 나를 팔로우하거나 내 추억을 열면 여기에 모여요.</span>
        </Empty>
      ) : (
        <ul className="noti-list">
          {n.items.map((item) => {
            const unread = n.isUnread(item);
            return (
              <li key={item.key}>
                <Link className={`noti-row${unread ? ' noti-row--unread' : ''}`} to={item.to}>
                  <span className="noti-leading">
                    <Leading n={item} />
                  </span>
                  <span className="noti-text">
                    <span className="noti-top">
                      <span className={`noti-kind noti-kind--${item.kind}`}>{KIND_LABEL[item.kind]}</span>
                      <span className="noti-time">{formatRelative(item.at)}</span>
                    </span>
                    <strong>{item.title}</strong>
                    <span className="noti-body">{item.body}</span>
                  </span>
                  {unread && <span className="noti-dot" aria-label="새 알림" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
