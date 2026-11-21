# 웹 ↔ 앱 메시지 규약 (안드로이드 웹뷰)

`src/native/bridge.ts`. 모든 메시지는 JSON 문자열. 웹은 `window`와 `document` 둘 다에서 받습니다.

| 방향 | type | 내용 | 웹이 하는 일 / 보내는 때 |
|---|---|---|---|
| 앱 → 웹 | `location` | `coords: { latitude, longitude, accuracy, heading?, speed? }` | 앱 안에서는 브라우저 geolocation 대신 이것만 씀. `heading`(° 북=0, 시계 방향)·`speed`(m/s)는 선택: 1.5m/s 이상이면 지도 방향 표시에 GPS 이동 방향으로 씀 |
| 앱 → 웹 | `heading` | `heading: 0~360` (° 북=0, 시계 방향), `source: "compass" \| "gps"` | 지도 내 위치 점의 방향 부채꼴. **최근 3초 안에 온 값이 있으면 웹 센서보다 우선**, 안 오면 웹 센서(나침반)·GPS 이동 방향을 씀. 서버로 보내지 않음 |
| 앱 → 웹 | `openCapsule` | `capsuleId` | `/?focus=<id>`로 이동 → 데이터가 오면 지도가 그 캡슐로 이동·선택 |
| 웹 → 앱 | `ready` | — | 웹이 처음 로드됐을 때 |
| 웹 → 앱 | `auth` | `accessToken` (로그아웃이면 `null`) | 로그인·가입·로그아웃 직후, 그리고 토큰을 가진 채 앱이 다시 열렸을 때 |
| 웹 → 앱 | `refreshGeofences` | — | 캡슐을 묻거나 열었을 때 |

`window.ReactNativeWebView`가 있으면 앱 안으로 판단합니다.

## 방향(`heading`) 메시지 보내기 (앱 쪽 구현 참고)

- 기기 나침반(예: `expo-location`의 `watchHeadingAsync` → `trueHeading`, 없으면 `magHeading`)을 지도 화면에서 받아 보냅니다.
  ```js
  webviewRef.current?.postMessage(JSON.stringify({ type: 'heading', heading: h.trueHeading >= 0 ? h.trueHeading : h.magHeading, source: 'compass' }));
  ```
- 초당 5~10번이면 충분합니다 (웹이 부드럽게 이어 붙임). 화면이 꺼지거나 앱이 백그라운드면 멈춰 주세요 (배터리).
- 값이 3초 넘게 안 오면 웹은 자기 센서로 돌아갑니다. 정확도가 낮을 때(`accuracy`가 나쁠 때)는 보내지 않아도 됩니다.

## 카메라 촬영·음성 녹음을 앱(웹뷰) 안에서 쓰려면 (앱이 할 일)

웹은 `<input type="file" accept="image/*" capture="environment">`(사진 찍기), `accept="video/*" capture="environment"`(동영상 찍기),
`getUserMedia({ audio: true })`(음성 녹음)를 씁니다. 웹에서는 아무것도 더 할 수 없고, 앱 설정이 있어야 동작합니다.

1. **권한 선언** (`app.json` / `app.config.js`)
   ```json
   {
     "expo": {
       "android": { "permissions": ["CAMERA", "RECORD_AUDIO"] },
       "ios": { "infoPlist": {
         "NSCameraUsageDescription": "추억에 담을 사진·동영상을 찍을 때 카메라를 써요",
         "NSMicrophoneUsageDescription": "추억에 담을 음성을 녹음하거나 동영상 소리를 담을 때 마이크를 써요"
       } }
     }
   }
   ```
   - 앨범에서 고르기는 시스템 파일 선택기를 쓰므로 보통 저장소 권한이 필요 없습니다 (Android 13+ 사진 선택기).
2. **실행 중 권한 요청**: 웹뷰는 앱이 이미 가진 권한만 쓸 수 있습니다. 묻기 화면에 들어가기 전이나 첫 촬영 전에
   `Camera.requestCameraPermissionsAsync()`(expo-camera) · `Audio.requestPermissionsAsync()`(expo-av) 등으로 받아 두세요.
3. **react-native-webview 설정**
   ```jsx
   <WebView
     source={{ uri: 'https://moit.smthon.workers.dev' }}
     javaScriptEnabled
     domStorageEnabled
     allowFileAccess                       // Android: <input type=file> 파일 선택기
     allowsInlineMediaPlayback             // iOS: 동영상·녹음 미리듣기를 전체화면 없이
     mediaPlaybackRequiresUserAction={false}
     mediaCapturePermissionGrantType="grant" // iOS 15+: getUserMedia 권한을 웹뷰가 다시 묻지 않게 (앱 권한이 있을 때)
     geolocationEnabled                     // 앱이 location 메시지를 안 보낼 때 대비
   />
   ```
   - **Android `getUserMedia`(음성 녹음)**: react-native-webview는 웹 페이지의 카메라·마이크 요청(`WebChromeClient.onPermissionRequest`)을
     앱이 해당 권한을 가지고 있으면 허용합니다. 앱 권한이 없으면 웹에서는 "마이크를 쓸 수 없어요"가 뜹니다. → 2번에서 먼저 받기.
   - **Android `capture` 입력**: react-native-webview의 파일 선택기가 카메라 앱을 같이 띄우려면 `CAMERA` 권한이 필요합니다.
     권한이 없으면 카메라 없이 파일 선택만 열릴 수 있습니다.
   - 버전마다 동작이 조금씩 달라서 **실기기에서 꼭 확인 필요**: 사진 찍기 → 올리기, 동영상 찍기 → 올리기, 음성 녹음 → 듣기.
4. 일부 안드로이드 카메라는 동영상을 **3GP(`video/3gpp`)** 로 줍니다. 서버가 받지 않아 웹이 안내 문구와 함께 거부합니다.
   이 경우가 나오면 알려 주세요 (서버 허용 여부 결정).
