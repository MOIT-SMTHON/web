/**
 * 데모 모드 잠금.
 * 데모 모드(지도를 길게 눌러 가상 위치)는 위치를 속일 수 있어서 평소엔 숨긴다.
 *  - `?demo=1`로 한 번 접속하면 이 기기(브라우저)에서 데모 기능이 보인다 (localStorage에 기억)
 *  - `?demo=0`으로 접속하면 다시 숨기고 가상 위치도 지운다
 * 주소창에서 파라미터는 바로 지운다. 서버는 여전히 기기가 보낸 위치를 믿으므로 보안 장치는 아니다.
 */
import { storage } from './storage';

function readDemoAccess(): boolean {
  if (typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  const q = url.searchParams.get('demo');
  if (q === '1') storage.set('demo.allowed', true);
  if (q === '0') {
    storage.remove('demo.allowed');
    storage.remove('demo.enabled');
    storage.remove('demo.position');
  }
  if (q !== null) {
    url.searchParams.delete('demo');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  return storage.get('demo.allowed', false);
}

/** 앱을 연 시점에 한 번 정해진다 */
export const demoAllowed = readDemoAccess();
