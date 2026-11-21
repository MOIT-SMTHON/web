/**
 * 웹 푸시 구독: "누가 나를 팔로우함", "친구가 내 추억을 엶" 두 가지.
 * ("친구가 새 추억을 묻음" 알림은 없앴다: 추억이 있다는 사실은 근처에서 갑자기 발견돼야 해서)
 * 아이폰은 Safari 탭에서는 안 되고, 홈 화면에 추가한 앱(iOS 16.4+)에서만 된다.
 * 안드로이드 앱(웹뷰)은 앱이 직접 로컬 알림을 띄우므로 여기서는 쓰지 않는다.
 */
import { pushApi } from '../api/endpoints';
import { isInApp } from '../native/bridge';
import { isIOS, isStandalone } from './platform';

export type PushSupport = 'ok' | 'needsInstall' | 'inApp' | 'unsupported';

export function pushSupport(): PushSupport {
  if (isInApp()) return 'inApp';
  const has = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIOS() && !isStandalone()) return 'needsInstall';
  return has ? 'ok' : 'unsupported';
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  // 개발 서버(5173)에는 서비스 워커가 없다 → 기다리지 않음
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? navigator.serviceWorker.ready : null;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ok') return null;
  const reg = await registration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function keyToBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** 알림 권한을 받고 구독해서 서버에 등록. 실패 이유는 Error 메시지로 */
export async function enablePush(): Promise<void> {
  if (pushSupport() !== 'ok') throw new Error('이 브라우저에서는 알림을 받을 수 없어요');
  const reg = await registration();
  if (!reg) throw new Error('앱 설치 상태에서만 알림을 켤 수 있어요 (새로고침 후 다시 시도해 주세요)');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('알림 권한이 꺼져 있어요. 설정에서 알림을 허용해 주세요');
  const cfg = await pushApi.config();
  if (!cfg.enabled || !cfg.publicKey) throw new Error('서버에 알림 설정이 아직 없어요');
  let sub = await reg.pushManager.getSubscription();
  // 서버 키가 바뀌었으면 다시 구독
  if (sub && sub.options.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey);
    const want = keyToBytes(cfg.publicKey);
    if (cur.length !== want.length || cur.some((b, i) => b !== want[i])) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(cfg.publicKey) });
  await pushApi.subscribe(sub.toJSON());
}

/** 서버 등록을 지우고 브라우저 구독도 끊는다 */
export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await pushApi.unsubscribe(sub.endpoint);
  } finally {
    await sub.unsubscribe().catch(() => false);
  }
}

/** 로그인할 때: 이 기기가 이미 구독 중이면 지금 계정으로 다시 등록 (조용히) */
export async function resyncPush(): Promise<void> {
  try {
    if (Notification.permission !== 'granted') return;
    const sub = await currentSubscription();
    if (sub) await pushApi.subscribe(sub.toJSON());
  } catch {
    /* ignore */
  }
}

/** 로그아웃할 때: 이 기기로 이전 계정 알림이 오지 않게 서버 등록만 지운다 (최대 1.5초 기다림) */
export async function forgetPushOnLogout(): Promise<void> {
  const job = (async () => {
    const sub = await currentSubscription();
    if (sub) await pushApi.unsubscribe(sub.endpoint);
  })().catch(() => {});
  await Promise.race([job, new Promise((r) => setTimeout(r, 1500))]);
}
