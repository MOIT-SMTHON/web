/** 기기·실행 방식 판별 (안내 문구용) */
export const isIOS = (): boolean =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 홈 화면에 추가한 앱으로 열었는지 (Safari 탭이 아니라) */
export const isStandalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * 위치 권한을 "매번 묻지 않게" 하는 방법. 브라우저·폰 설정이라 웹 코드로는 바꿀 수 없다.
 * 아이폰 Safari는 사이트 설정이 "묻기"면 앱을 열 때마다 다시 물어본다.
 */
export function locationPermissionHelp(): string {
  if (isIOS()) {
    return isStandalone()
      ? '아이폰 홈 화면 앱은 열 때마다 위치를 다시 물을 수 있어요. 설정 › 앱 › Safari › 위치를 "허용"으로 바꾸면 덜 물어봐요.'
      : 'Safari 주소창의 "가가"(aA) › 웹 사이트 설정 › 위치를 "허용"으로 바꾸면 다음부터 묻지 않아요. 전체 설정은 설정 › 앱 › Safari › 위치에 있어요.';
  }
  return '주소창 왼쪽 자물쇠(사이트 정보) › 권한 › 위치를 "허용"으로 바꾸면 다음부터 묻지 않아요.';
}
