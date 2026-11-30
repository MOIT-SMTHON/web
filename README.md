# MOIT · Web

> **MOIT — MEMORY를 잇다**
> 장소에 추억을 묻어 두면, 친구가 그곳에 가까워질수록 추억이 단계적으로 드러나는 **위치 기반 타임캡슐** 서비스의 웹(PWA)입니다.

> [!NOTE]
> 2026년 11월 SMTHON 해커톤 결과물입니다. 해커톤이 끝나 배포 환경은 모두 내렸고, [로컬에서 실행](#실행)할 수 있습니다. 서비스 소개와 화면은 [MOIT-SMTHON](https://github.com/MOIT-SMTHON)에 있습니다.

| 저장소 | 역할 | 스택 |
|---|---|---|
| [server](https://github.com/MOIT-SMTHON/server) | Spring Boot API, 거리 단계 판정, 잠금, 미디어 서명 URL | Java 21 · Spring Boot 4.2 · PostgreSQL 17 |
| **web** (여기) | PWA, 카카오맵 지도 화면 (iPhone·Android 공용 화면) | React 19 · Vite 8 · TypeScript |
| [app](https://github.com/MOIT-SMTHON/app) | 안드로이드 앱 (웹뷰 + 백그라운드 지오펜스 알림) | React Native · Expo |

## 하는 일

아이폰은 Safari PWA로, 안드로이드는 같은 웹을 [app](https://github.com/MOIT-SMTHON/app)의 웹뷰로 씁니다. 화면을 한 번 만들어 두 플랫폼에서 함께 씁니다.

| 기능 | 내용 |
|---|---|
| **다가갈수록 드러나는 지도** | 400m 안: 중심이 일부러 어긋난 안개 원 / 200m 안: 추억 중심의 과녁 원(200m·100m) / 100m 안: 캡슐 아이콘이 나타나고 열기 |
| **추억 묻기** | 사진 5장·영상 1개·음성 1개·글. 위치는 현재 위치, 지도에 핀 꽂기, 카카오 장소 검색 중에서 선택 (현재 위치 500m 안) |
| **잠금** | 질문(날짜·선택지·직접 쓴 질문) 또는 4자리 PIN, 시간 잠금 |
| **친구** | 서로 팔로우하면 친구. 공개 대상을 친구 전체·지정한 사람·나만으로 선택 |
| **열기 연출** | 흔들리다 열리는 애니메이션, 묻은 뒤에는 묻히는 연출 후 지도로 이동 |
| **데모 모드** | 걷지 않고 400 → 200 → 100m 흐름을 재현하는 시연용 기능 |

## 기술적으로 고민한 부분

- **원은 내 위치가 아니라 추억 기준으로** 그립니다. 추억에 가까워질수록 드러나는 느낌을 주기 위해서입니다. 400m 단계의 원은 서버가 준 어긋난 중심으로 그려서 위치가 미리 드러나지 않습니다.
- **지도에는 목표 추억 하나의 원만** 그리고, 나머지는 하단 목록(단계·거리순)에서 골라 목표를 바꿉니다. 추억이 많아져도 지도가 어지럽지 않게 하려는 선택입니다.
- **상태를 색만이 아니라 모양으로도 구분**합니다. 안개=점선 원과 "?", 잠김=자물쇠, 열 수 있음=빛나는 육각형, 열림=보낸 사람 첫 글자.
- **화면 밖 추억은 지도 가장자리 화살표와 거리**로 알려 줍니다.
- **서버 호출은 20m 이상 이동했거나 10초가 지났을 때만** 합니다. 새 요청을 보낼 때는 이전 요청을 취소해서 오래된 응답이 화면을 덮어쓰지 않게 했습니다.
- 정확한 좌표가 있는 캡슐까지의 거리는 **걷는 동안 바로 바뀌도록 프론트에서 실시간 계산**하고, 단계 판정과 열기는 항상 서버 값을 기준으로 합니다.
- 사진은 **긴 변 1920px, JPEG 0.8로 줄여서** 올리고, 업로드는 파일별 진행률을 보여 주며 실패한 파일만 다시 시도합니다.

설계 결정 전체와 이유는 [docs/decisions.md](docs/decisions.md)에 정리했습니다.

## 기술 스택

| 영역 | 사용 |
|---|---|
| 언어·프레임워크 | TypeScript, React 19, React Router |
| 빌드 | Vite 8, vite-plugin-pwa |
| 지도 | 카카오맵 JavaScript SDK (지도·장소 검색) |
| 상태 관리 | 라이브러리 없이 context + 작은 훅 (화면 수가 적고, 디자인 교체 때 의존성을 줄이려고) |
| 알림 | Web Push (Service Worker) |
| 배포 | Cloudflare Workers (정적 배포) |

## 폴더 구조

```
src/
├─ styles/tokens.css    디자인 토큰 (색·글꼴·간격은 여기서만)
├─ config/env.ts        환경 변수는 여기서만 읽음
├─ api/                 API 클라이언트, 엔드포인트, 타입
├─ auth/                로그인 상태
├─ location/            위치 공급자 (앱 / 브라우저 / 데모 모드)
├─ native/bridge.ts     웹 ↔ 안드로이드 앱 메시지
├─ kakao/               카카오맵 SDK 로더
├─ components/          공용 UI (캡슐 아이콘, 지도 도형, 잠금 입력 등)
└─ features/            화면별 폴더: use*.ts(데이터) + *.tsx(화면)
   └─ map/ bury/ capsule/ friends/ profile/ auth/ permissions/
scripts/                테스트, 아이콘 생성
docs/                   상세 문서
```

## 실행

Node 22.12 이상이 필요합니다. 백엔드는 [server](https://github.com/MOIT-SMTHON/server)를 로컬에서 실행해 연결합니다.

```bash
npm install
cp .env.example .env   # 값 채우기 (아래 환경 변수 표)
npm run dev            # http://localhost:5173
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (5173) |
| `npm run build` | 타입 검사 + 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 (4173, PWA 확인용) |
| `npm run test:api` · `test:ui` · `test:voice` | 테스트 → [docs/testing.md](docs/testing.md) |

### 환경 변수

| 변수 | 설명 |
|---|---|
| `VITE_API_BASE_URL` | 백엔드 주소, 끝에 `/api` 포함. 예: `http://localhost:8080/api` |
| `VITE_KAKAO_JS_KEY` | 카카오 디벨로퍼스의 **JavaScript 키** (REST 키 아님). 사이트 도메인에 `http://localhost:5173` 등록 필요 |

`VITE_` 값은 빌드 결과에 들어가 브라우저에서 보이므로 비밀값은 넣지 않습니다.

## 데모 모드

걸어가지 않고 400 → 200 → 100m 흐름을 확인하는 시연·테스트용 기능입니다. 위치를 속일 수 있어서 **평소에는 숨겨져 있습니다.**

- 켜기: 주소 뒤에 `?demo=1`을 붙여 한 번 접속하면 그 기기에서는 계속 보입니다.
- 사용: 지도를 **길게 누르면**(PC는 오른쪽 클릭) 그 자리가 가상 위치가 되고, **[데모: 50m 다가가기]**로 캡슐 쪽으로 이동합니다.
- 숨기기: `?demo=0`으로 접속하면 다시 숨겨지고 가상 위치도 지워집니다.

화면에서 숨기는 것일 뿐 보안 장치는 아닙니다 (서버는 기기가 보낸 위치를 믿음).

## 문서

| 문서 | 내용 |
|---|---|
| [docs/decisions.md](docs/decisions.md) | 설계 결정과 이유 |
| [docs/app-bridge.md](docs/app-bridge.md) | 안드로이드 앱과 주고받는 메시지 규약 |
| [docs/testing.md](docs/testing.md) | 테스트 방법과 확인 범위 |
| [docs/deploy.md](docs/deploy.md) | 당시 Cloudflare Workers 배포 설정 |

## 한계와 개선 방향

- 아이폰 PWA와 웹 푸시는 실기기 확인을 충분히 하지 못했습니다.
- PWA 아이콘은 임시 이미지입니다.
- 장소 검색 결과는 15건까지만 보여 줍니다.
