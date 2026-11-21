/**
 * 단계가 바뀔 때(예: FOG → REVEALED) 배너와 진동을 한 번만 보여준다.
 * 캡슐마다 마지막 단계를 기억(localStorage)하고, 더 가까운 단계로 올라갈 때만 알린다.
 * 멀어져서 단계가 내려가면 그 단계로 기억하므로, 다시 다가오면 또 알린다.
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { storage } from '../../lib/storage';
import type { MapCapsule } from './useMapCapsules';
import { appendAlertLog } from '../notifications/alertLog';

const RANK: Record<string, number> = { FOG: 1, REVEALED: 2, OPENABLE: 3 };

export interface StageAlert {
  key: number;
  message: string;
  capsuleId?: number;
  tone: 'fog' | 'locked' | 'openable';
}

export function useStageAlerts(capsules: MapCapsule[], ready: boolean) {
  const [alert, setAlert] = useState<StageAlert | null>(null);
  // 계정마다 따로 기억 (한 기기에서 여러 계정으로 테스트해도 배너가 빠지지 않게)
  const userId = useAuth().user?.id ?? 'anon';
  const key = `stages.seen.${userId}`;
  const seen = useRef<Record<string, number>>(storage.get(key, {}));

  useEffect(() => {
    if (!ready) return;
    const next: Record<string, number> = {};
    const ups: MapCapsule[] = [];
    for (const c of capsules) {
      const r = RANK[c.stage];
      if (!r) continue;
      next[c.id] = r;
      if (r > (seen.current[c.id] ?? 0)) ups.push(c);
    }
    seen.current = next;
    storage.set(key, next);
    if (!ups.length) return;

    const openable = ups.filter((c) => c.stage === 'OPENABLE');
    const revealed = ups.filter((c) => c.stage === 'REVEALED');
    const fog = ups.filter((c) => c.stage === 'FOG');
    let a: Omit<StageAlert, 'key'>;
    if (openable.length) a = { message: '추억을 열 수 있어요', capsuleId: openable[0].id, tone: 'openable' };
    else if (revealed.length) a = { message: '정확한 위치를 확인할 수 있어요', capsuleId: revealed[0].id, tone: 'locked' };
    else a = { message: `근처에서 누군가의 추억 ${fog.length}건이 발견되었어요`, tone: 'fog' };
    setAlert({ ...a, key: Date.now() });
    appendAlertLog(userId, a); // 알림 화면에서 다시 볼 수 있게
    navigator.vibrate?.([80, 40, 80]);
  }, [capsules, ready, key, userId]);

  // 4초 뒤 자동으로 닫힘
  useEffect(() => {
    if (!alert) return;
    const t = window.setTimeout(() => setAlert(null), 4000);
    return () => window.clearTimeout(t);
  }, [alert]);

  return { alert, dismiss: () => setAlert(null) };
}
