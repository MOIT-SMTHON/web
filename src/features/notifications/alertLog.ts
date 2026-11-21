/**
 * 지도 화면에 떴던 "근처 추억" 알림 기록 (이 기기에만 저장).
 * 서버는 근처 발견 알림을 보내지 않으므로(앱이 위치로 직접 판단), 알림 화면에 보이려면 여기 남겨 둔다.
 */
import { storage } from '../../lib/storage';

export interface AlertLogEntry {
  at: string;
  message: string;
  capsuleId?: number;
  tone: 'fog' | 'locked' | 'openable';
}

const MAX = 50;
const key = (userId: number | string) => `alerts.log.${userId}`;

export function readAlertLog(userId: number | string): AlertLogEntry[] {
  return storage.get<AlertLogEntry[]>(key(userId), []);
}

export function appendAlertLog(userId: number | string, e: Omit<AlertLogEntry, 'at'>) {
  const list = [{ ...e, at: new Date().toISOString() }, ...readAlertLog(userId)].slice(0, MAX);
  storage.set(key(userId), list);
}
