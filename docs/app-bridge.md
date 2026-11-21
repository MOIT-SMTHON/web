# 웹 ↔ 앱 메시지 규약 (안드로이드 웹뷰)

`src/native/bridge.ts`. 모든 메시지는 JSON 문자열. 웹은 `window`와 `document` 둘 다에서 받습니다.

| 방향 | type | 내용 | 웹이 하는 일 / 보내는 때 |
|---|---|---|---|
| 앱 → 웹 | `location` | `coords: { latitude, longitude, accuracy }` | 앱 안에서는 브라우저 geolocation 대신 이것만 씀 |
| 앱 → 웹 | `openCapsule` | `capsuleId` | `/?focus=<id>`로 이동 → 데이터가 오면 지도가 그 캡슐로 이동·선택 |
| 웹 → 앱 | `ready` | — | 웹이 처음 로드됐을 때 |
| 웹 → 앱 | `auth` | `accessToken` (로그아웃이면 `null`) | 로그인·가입·로그아웃 직후, 그리고 토큰을 가진 채 앱이 다시 열렸을 때 |
| 웹 → 앱 | `refreshGeofences` | — | 캡슐을 묻거나 열었을 때 |

`window.ReactNativeWebView`가 있으면 앱 안으로 판단합니다.
