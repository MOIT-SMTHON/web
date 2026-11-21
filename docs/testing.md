# 테스트

모든 테스트는 **배포된 백엔드·R2**에 실제로 요청하고, `test_`로 시작하는 계정을 새로 만듭니다.

| 명령 | 하는 일 |
|---|---|
| `npm run test:api` | API 스모크 테스트 44개 (가입 → 친구 → 묻기·업로드 → 단계 변화 → 잠금 열기 등) |
| `npm run test:ui` | headless Chrome 화면 E2E 네 묶음: 메인 흐름(`ui`), 동영상(`media`), 앱 메시지 규약(`bridge`), 추억 1·3·10개일 때 지도와 발견 목록(`discovery`). `npm run dev`를 켠 상태에서 |
| `npm run test:optional` | "여유 있으면" 기능 화면 E2E: 프로필 사진·닉네임·QR, 친구 묶음, 직접 쓴 질문으로 열기, 24시간 이내 수정, QR 링크로 팔로우. 서버 배포 전이면 `API_URL=http://localhost:8080/api` |
| `npm run test:follows` | 팔로워·팔로잉 목록 E2E (360px 폭): 새 팔로워 배지·강조·봤음 처리, 맞팔로우, "대기 중" 취소·다시 팔로우, 알림 설정 스위치, 시·분 표시 |
| `npm run test:voice` | 음성 녹음 E2E. 실제 마이크를 쓰려고 Chrome **창을 띄움** (headless는 이 Mac에서 `getUserMedia`가 멈춤). `VOICE_FAKE=1`이면 가짜 장치 |

- 다른 주소를 대상으로: `APP_URL=https://moit.smthon.workers.dev npm run test:ui`
- Chrome 경로: `CHROME_PATH`, 스크린샷: `.scratch/shots/`

## 확인한 것 (2026-11-21)

| 대상 | 결과 |
|---|---|
| `test:api` | 44개 통과 — 단계 변화(450/350/150/50m), 잠금 열기·5회 실패 대기, 500m 밖 위치 거부, 공개 범위, 미디어 개수·길이 제한 |
| `test:ui` (5173 · 4173 · 배포 주소) | 세 묶음 모두 통과 — 가입 → 친구 → 묻기 → 데모 모드로 발견 → 열기, 동영상 업로드·재생, 앱 메시지 규약 |
| `test:voice` (PC Chrome, 실제 마이크) | 녹음 → 업로드 → 묻기 → 재생 통과 |

### "여유 있으면" 기능 (2026-11-21, 로컬 서버 + 5173)

- `test:optional` 17개 통과
- 웹 푸시: 빌드(4173) + 실제 Chrome에서 구독 → 친구가 묻기 → 서비스 워커 알림 "푸시A님이 새 추억을 묻었어요" 표시 확인 (FCM, aes128gcm)

### 팔로워·팔로잉, 알림 설정 (2026-11-21, 운영 API + 5173)

- `test:follows` 31개 통과 (360px 폭, 한국 시간대)
- 서비스 워커: 빌드(4173)에 팔로우 알림 payload(`url: /friends`, `tag: follow-{id}`)를 DevTools로 보내 알림 표시 → 누르면 열린 앱이 `/friends`로 이동 확인

## 확인하지 못한 것 (실기기 필요)

- 폰에서의 음성 녹음 (iOS Safari의 audio/mp4, 안드로이드 웹뷰)
- 아이폰 PWA·안드로이드 웹뷰 실기기, HEIC 사진, 아이폰↔안드로이드 교차 재생, 실제 걷기
- 사진 5장 / 2분 동영상처럼 큰 파일의 업로드 시간
- 아이폰 홈 화면 앱의 웹 푸시 (Apple 푸시 서버)

## 테스트 계정 정리

테스트 계정은 모두 아이디가 `test_`로 시작하고 비밀번호는 `test-password-123`입니다. 캡슐·팔로우·열람 기록은 사용자를 지우면 같이 지워집니다.

```sql
DELETE FROM users WHERE login_id LIKE 'test\_%';
```

R2에 올라간 테스트 파일은 버킷에 남으니 필요하면 직접 지웁니다.
