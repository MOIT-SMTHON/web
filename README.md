# MOIT Web

**MOIT — MEMORY를 잇다.** 장소에 추억을 묻어두면, 친구가 그 장소에 가까워질수록 추억이 단계적으로 드러나는 위치 기반 타임캡슐 서비스의 웹(PWA)입니다.

| 거리 | 보이는 것 |
|---|---|
| 400m 안 | 흐린 안개 원 + "?" (근처에 추억이 있음) |
| 200m 안 | 정확한 위치의 잠긴 캡슐 |
| 100m 안 | 빛나는 캡슐, [열기] (잠금이 있으면 질문·비밀번호) |

아이폰은 Safari PWA로, 안드로이드는 같은 웹을 앱 웹뷰로 띄웁니다.

**배포:** https://moit.smthon.workers.dev

## 기술 스택

React 19 · Vite 8 · TypeScript · React Router · vite-plugin-pwa · 카카오맵 JS SDK

## 시작하기

Node 22.12 이상이 필요합니다.

```bash
npm install
cp .env.example .env   # 값 채우기
npm run dev            # http://localhost:5173
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (5173) |
| `npm run build` | 타입 검사 + 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 (4173, PWA 확인용) |
| `npm run test:api` · `test:ui` · `test:voice` | 테스트 → [docs/testing.md](docs/testing.md) |

## 환경 변수

| 변수 | 설명 |
|---|---|
| `VITE_API_BASE_URL` | 백엔드 주소, 끝에 `/api` 포함 |
| `VITE_KAKAO_JS_KEY` | 카카오 **JavaScript 키** (REST 키 아님) |

`VITE_` 값은 빌드 결과에 들어가 브라우저에서 보이므로 비밀값은 넣지 않습니다.

## 접속 허용 주소

아래 주소는 **카카오 사이트 도메인 · 백엔드 `CORS_ALLOWED_ORIGINS` · R2 버킷 CORS** 세 곳에 모두 등록돼 있어야 합니다. 주소를 추가할 때도 세 곳에 함께 넣습니다.

- `http://localhost:5173`, `http://localhost:4173`
- `https://moit.smthon.workers.dev`

`CORS_ALLOWED_ORIGINS`는 따옴표 없이 쉼표로만 잇습니다.

## 폴더 구조

```
src/
├─ styles/tokens.css    디자인 토큰 (색·글꼴·간격 등은 여기서만)
├─ config/env.ts        환경 변수는 여기서만 읽음
├─ api/                 API 클라이언트, 엔드포인트, 타입
├─ auth/                로그인 상태
├─ location/            위치 공급자 (앱 / 브라우저 / 데모 모드)
├─ native/bridge.ts     웹 ↔ 안드로이드 앱 메시지
├─ kakao/               카카오맵 SDK 로더
├─ components/          공용 UI (CapsuleIcon, 지도, 잠금 입력 등)
└─ features/            화면별 폴더: use*.ts(데이터) + *.tsx(화면)
   └─ map/ bury/ capsule/ friends/ profile/ auth/ permissions/
scripts/                테스트, 아이콘 생성
docs/                   상세 문서
```

디자인을 바꿀 때는 `src/styles/tokens.css`와 `src/components/capsule/CapsuleIcon.tsx`부터 보면 됩니다. 데이터 훅(`use*.ts`)은 건드리지 않아도 됩니다.

## 데모 모드

걸어가지 않고 400 → 200 → 100m 흐름을 확인하는 시연·테스트용 기능입니다. 위치를 속일 수 있어서 **평소에는 숨겨져 있습니다.**

- 켜기: 주소 뒤에 `?demo=1`을 붙여 한 번 접속 (예: `https://moit.smthon.workers.dev/?demo=1`). 그 기기에서는 계속 보입니다.
- 사용: 지도를 **길게 누르면**(PC는 오른쪽 클릭) 그 자리가 가상 위치가 되고, **[데모: 50m 다가가기]** 로 캡슐 쪽으로 이동합니다.
- 숨기기: `?demo=0`으로 접속하면 다시 숨겨지고 가상 위치도 지워집니다.

화면에서 숨기는 것일 뿐 보안 장치는 아닙니다 (서버는 기기가 보낸 위치를 믿음).

## 문서

| 문서 | 내용 |
|---|---|
| [docs/deploy.md](docs/deploy.md) | Cloudflare Workers 배포 설정, 배포 후 확인 |
| [docs/app-bridge.md](docs/app-bridge.md) | 안드로이드 앱과 주고받는 메시지 규약 |
| [docs/decisions.md](docs/decisions.md) | 설계 결정과 이유 |
| [docs/testing.md](docs/testing.md) | 테스트 방법, 확인 범위, 테스트 계정 정리 |

## 남은 일

- [ ] 폰 실기기 확인: 위치·카메라·음성 녹음, 아이폰 PWA 설치, 아이폰↔안드로이드 미디어 재생
- [ ] 디자인 적용: 토큰 값, 캡슐 아이콘, 애니메이션, 빈 상태·권한 거부 화면
- [ ] 정식 PWA 아이콘 (지금은 임시)
- [ ] 장소 검색 결과 더 보기 (지금은 15건)
- [ ] 웹 푸시 실기기 확인 (아이폰 홈 화면 앱, 안드로이드 Chrome). 서버 Railway에 `VAPID_*` 변수 필요
