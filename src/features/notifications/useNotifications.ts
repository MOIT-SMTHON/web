/**
 * 알림 목록 = 서버가 푸시로 보내는 일 + 지도에서 떴던 근처 알림을, 이미 있는 API로 다시 모은 것.
 *  - 팔로우·친구 됨: GET /follows/followers (누가, 언제)
 *  - 내 추억을 열었어요: GET /me/capsules → 연 사람이 있는 추억만 GET /capsules/{id} 의 opens (누가, 언제)
 *  - 근처 추억 발견: 이 기기에 남긴 기록 (alertLog)
 * 서버에 알림 보관함 API가 생기면 이 파일만 그 API로 바꾸면 된다.
 * 읽음 표시는 "마지막으로 알림 화면을 본 시각"을 이 기기에 저장해 판단한다.
 */
import { useCallback, useState } from 'react';
import { capsuleApi, friendsApi, meApi } from '../../api/endpoints';
import type { User } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { storage } from '../../lib/storage';
import { useQuery } from '../../lib/useQuery';
import { readAlertLog } from './alertLog';

export type NotificationKind = 'follow' | 'friend' | 'opened' | 'nearby' | 'openable';

export interface NotificationItem {
  key: string;
  kind: NotificationKind;
  at: string;
  title: string;
  body: string;
  /** 누르면 갈 곳 */
  to: string;
  user?: User;
}

const time = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

/** 연 사람을 확인할 내 추억 수 (최근 것부터) — 요청이 너무 많아지지 않게 */
const MAX_CAPSULES = 20;

async function load(userId: number): Promise<NotificationItem[]> {
  const [followers, mine] = await Promise.all([friendsApi.followers(), meApi.capsules()]);
  const items: NotificationItem[] = [];

  for (const f of followers.followers) {
    items.push(
      f.friend
        ? { key: `friend-${f.id}`, kind: 'friend', at: f.followedAt, title: `${f.nickname}님과 친구가 됐어요`, body: '이제 서로의 추억을 찾을 수 있어요.', to: '/friends', user: f }
        : { key: `follow-${f.id}`, kind: 'follow', at: f.followedAt, title: `${f.nickname}님이 나를 팔로우했어요`, body: '맞팔로우하면 친구가 돼요.', to: '/friends', user: f },
    );
  }

  const opened = [...mine]
    .filter((c) => c.openedCount > 0)
    .sort((a, b) => time(b.createdAt) - time(a.createdAt))
    .slice(0, MAX_CAPSULES);
  const details = await Promise.all(opened.map((c) => capsuleApi.get(c.id).catch(() => null)));
  for (const d of details) {
    for (const o of d?.opens ?? []) {
      items.push({
        key: `opened-${d!.id}-${o.user.id}`,
        kind: 'opened',
        at: o.openedAt,
        title: `${o.user.nickname}님이 내 추억을 열었어요`,
        body: d!.placeName ? `${d!.placeName}에 묻은 추억` : '누가 언제 열었는지 확인해 보세요.',
        to: `/capsules/${d!.id}`,
        user: o.user,
      });
    }
  }

  readAlertLog(userId).forEach((a, i) =>
    items.push({
      key: `nearby-${a.at}-${i}`,
      kind: a.tone === 'openable' ? 'openable' : 'nearby',
      at: a.at,
      title: a.message,
      body: a.tone === 'openable' ? '100m 안이에요. 지금 열어 보세요.' : '가까이 가면 정확한 위치가 보여요.',
      to: a.capsuleId ? `/?focus=${a.capsuleId}` : '/',
    }),
  );

  return items.sort((a, b) => time(b.at) - time(a.at));
}

export function useNotifications() {
  const { user } = useAuth();
  const uid = user?.id ?? 0;
  const seenKey = `notifications.seen.${uid}`;
  const [seenAt, setSeenAt] = useState(() => storage.get<string>(seenKey, ''));
  const q = useQuery(() => load(uid), [uid], { enabled: !!user });
  const items = q.data ?? [];
  const isUnread = useCallback((n: NotificationItem) => time(n.at) > time(seenAt), [seenAt]);
  const unreadCount = items.filter(isUnread).length;
  /** 지금까지 온 알림을 읽음으로 저장 (이 화면의 새 알림 표시는 그대로, 다음에 볼 때부터 사라짐) */
  const saveSeen = useCallback(() => storage.set(seenKey, new Date().toISOString()), [seenKey]);
  /** 저장 + 지금 화면의 새 알림 표시도 바로 지움 */
  const markAllSeen = useCallback(() => {
    const now = new Date().toISOString();
    storage.set(seenKey, now);
    setSeenAt(now);
  }, [seenKey]);
  return { ...q, items, isUnread, unreadCount, saveSeen, markAllSeen };
}
