# MOIT Web

**MOIT — MEMORY를 잇다.** 특정 장소에 추억을 묻어두면, 친구가 그 장소에 가까이 갈수록 추억이 단계적으로 드러나는 위치 기반 타임캡슐 서비스의 웹(PWA)입니다. 아이폰은 Safari PWA로, 안드로이드는 같은 웹을 Expo 앱 껍데기의 웹뷰로 띄웁니다.

- 400m 안: "근처에서 추억 N건" — 흐린 안개 원(중심이 어긋남) + "?"
- 200m 안: 정확한 위치에 잠긴 캡슐
- 100m 안: 빛나는 캡슐, [열기] (잠금이 있으면 질문·비밀번호)

지금은 **기획서 11장 1단계(기능 구현, 기본 스타일)** 상태입니다. 디자인은 토큰과 컴포넌트만 갈아끼우면 되도록 나눠 두었습니다.

## 기술 스택

React 19 · Vite 8 · TypeScript · React Router 8 · vite-plugin-pwa · 카카오맵 JS SDK(지도 + services 장소 검색)

외부 상태 관리·UI 라이브러리 없이 React context + 작은 훅(`useQuery`)만 씁니다.

## 실행

```bash
npm install
cp .env.example .env     # 값 채우기 (아래 표)
npm run dev              # http://localhost:5173  — 백엔드·R2를 직접 부름
npm run preview          # 빌드 후 http://localhost:4173 — PWA(서비스 워커) 확인용
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (5173 고정, 카카오에 등록된 포트). Node 22.12 이상 |
| `npm run build` | 타입 검사(`typecheck`) + 프로덕션 빌드 (`dist/`) |
| `npm run typecheck` | 앱(`tsconfig.json`)과 vite 설정(`tsconfig.node.json`) 타입 검사 |
| `npm run preview` | 빌드 후 4173에서 미리보기 (PWA·서비스 워커 확인용). 백엔드·R2를 직접 부름 |
| `npm run test:api` | 배포된 백엔드에 실제로 요청하는 스모크 테스트 (44개 확인) |
| `npm run test:ui` | headless Chrome으로 화면 E2E (`npm run dev`를 켠 상태에서). 4173 대상은 `APP_URL=http://localhost:4173` |
| `npm run test:voice` | 음성 녹음 E2E. 실제 마이크를 쓰려고 Chrome **창을 띄움** (headless는 이 Mac에서 `getUserMedia`가 멈춤). `VOICE_FAKE=1`이면 가짜 장치 |

### 허용 주소 (CORS·카카오)

`http://localhost:5173`, `http://localhost:4173`이 **카카오 사이트 도메인 · 백엔드 `CORS_ALLOWED_ORIGINS` · R2 버킷 CORS** 세 곳에 모두 등록돼 있습니다. 배포 도메인이 정해지면 세 곳에 똑같이 추가하세요. `CORS_ALLOWED_ORIGINS`는 **따옴표 없이 쉼표로만** 잇습니다: `http://localhost:5173,http://localhost:4173,https://<배포 도메인>` (따옴표를 넣으면 모든 주소가 막힙니다).

## 환경 변수

`.env`(커밋 안 됨)에 넣습니다. `.env.example`만 커밋합니다.

| 변수 | 설명 |
|---|---|
| `VITE_API_BASE_URL` | 배포된 백엔드 주소, **끝에 `/api` 포함** (예: `https://xxx.up.railway.app/api`) |
| `VITE_KAKAO_JS_KEY` | 카카오디벨로퍼스 **JavaScript 키** (REST 키 아님). 사이트 도메인에 5173·4173·배포 도메인 등록 필요 |

## 배포 (Cloudflare Workers)

GitHub 레포(`MOIT-SMTHON/web`)를 Cloudflare **Workers**(정적 자산)에 연결해 `main`에 push할 때마다 자동 배포합니다. 설정은 레포의 `wrangler.jsonc`에 있습니다(빌드 결과 `dist`를 올리고, 없는 경로는 `index.html`로 보내는 SPA 라우팅).

### 처음 한 번 설정

Cloudflare 대시보드 → **Workers & Pages → Create → Import a repository** → `MOIT-SMTHON/web`.

| 항목 | 값 |
|---|---|
| Project name | `moit` (**`wrangler.jsonc`의 `name`과 같아야 함**. 바꾸면 둘 다 바꾸기) |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` (기본값) |
| Preview command | `npx wrangler preview` (기본값) |
| Enable Preview builds | 꺼도 됨 (미리보기 주소는 CORS·카카오에 없어서 지도·API가 막힘) |
| Protect with Cloudflare Access | 끔 (켜면 사용자가 로그인 벽에 막힘) |
| Path | `/` |
| API token | 새로 만들기 권장 (다른 프로젝트 토큰 재사용하지 않기) |
| **Build** 변수 | `VITE_API_BASE_URL`, `VITE_KAKAO_JS_KEY` — 값은 로컬 `.env`와 같게 |

- 배포 주소: **https://moit.smthon.workers.dev**
- Node 버전은 레포의 `.node-version`(22)을 읽습니다. Vite 8은 Node 20.19+ / 22.12+ 필요.
- **`VITE_` 변수는 "빌드" 변수여야 합니다.** 빌드할 때 JS에 박히기 때문에, Worker 런타임 변수(Settings → Variables and Secrets)에만 넣으면 **반영되지 않습니다**. 첫 배포 후 지도가 안 뜨고 콘솔에 "VITE_KAKAO_JS_KEY가 비어 있어요"가 보이면 **Settings → Build → Variables and secrets**에 넣고 다시 배포하세요.
- 변수 값을 바꾸면 다시 배포해야 반영됩니다.
- `VITE_` 변수는 브라우저에서 누구나 볼 수 있습니다. 백엔드 주소와 카카오 **JavaScript 키**는 공개돼도 되는 값이지만, `JWT_SECRET`·R2 접근 키·카카오 REST/Admin 키 같은 비밀값은 절대 넣지 마세요.

### 배포 주소 등록 (세 곳 모두)

배포 주소 `https://moit.smthon.workers.dev`는 세 곳에 모두 등록돼 있습니다(2026-11-21 확인). 커스텀 도메인 등 주소가 늘면 세 곳에 똑같이 추가하세요.

| 어디 | 무엇 |
|---|---|
| 카카오디벨로퍼스 → 앱 → 플랫폼 → Web 사이트 도메인 | 배포 주소 |
| 백엔드 배포 서버 환경 변수 `CORS_ALLOWED_ORIGINS` | 기존 값 뒤에 `,<배포 주소>` (**따옴표 없이 쉼표로만**) 후 재시작 |
| R2 버킷 → Settings → CORS policy | `AllowedOrigins`에 같은 주소 추가 (`PUT`·`GET` 허용) |

- 주소 끝에 `/`를 붙이지 않습니다. 커스텀 도메인을 붙이면 그 도메인도 세 곳에 추가합니다.

### 배포 후 확인

1. 배포 주소 접속 → 로그인 → 지도가 보임 (안 보이면 카카오 도메인 또는 빌드 변수)
2. 개발자 도구 콘솔에 CORS 에러가 없음 (있으면 `CORS_ALLOWED_ORIGINS`)
3. 사진 1장 묻기 성공 (업로드에서 막히면 R2 CORS)
4. 주소창에 `/me`를 직접 치고 새로고침 → 화면이 열림
5. **폰에서** 위치·카메라·마이크(음성 녹음) 권한 → HTTPS라 동작해야 함. 아이폰은 Safari 공유 → "홈 화면에 추가"로 PWA 설치 확인

## 폴더 구조

```
src/
├─ main.tsx, App.tsx        라우팅, 로그인 가드, 앱 메시지 연결(ready / openCapsule)
├─ styles/
│  ├─ tokens.css            ★ 디자인 토큰 — 색·글꼴·간격·모서리·그림자·움직임은 여기서만
│  └─ base.css              토큰만 참조하는 기본 스타일 (버튼, 입력, 카드, 시트)
├─ config/env.ts            환경 변수는 여기서만 읽음
├─ api/                     client(fetch·에러·R2 업로드 진행률), endpoints(API 목록), types(서버 DTO)
├─ auth/AuthProvider.tsx    토큰 보관(localStorage), 로그인·가입·로그아웃, 앱에 auth 메시지
├─ location/                ★ 위치 공급자 — 위치를 받는 곳은 여기 하나 (앱 / 브라우저 / 데모)
├─ native/bridge.ts         ★ 웹 ↔ 안드로이드 앱 메시지 규약 (기획서 8장)
├─ kakao/                   SDK 로더, 타입 선언, 토큰(CSS 변수) 값을 읽는 헬퍼
├─ lib/                     거리(하버사인), 단계 상수(400/200/100/500m), 포맷, storage, useQuery
├─ components/              그리기만 하는 공용 컴포넌트
│  ├─ capsule/CapsuleIcon   ★ 상태 4가지(fog / locked / openable / opened)를 받는 아이콘 하나
│  ├─ map/                  KakaoMap(길게 누르기 포함), MapCircle·MapOverlay(React 포털)·MapMarker, EdgeArrows, MyLocationDot
│  ├─ lock/                 숫자 칸 입력(날짜 6자리·PIN 4자리), 선택지 목록
│  └─ common/, user/        헤더, 빈 상태·로딩·에러, 아바타
└─ features/                화면별: use*.ts(데이터 훅) + *.tsx(그리기)
   ├─ map/                  메인 지도: useMapPage·useNearby·useMapCapsules·useStageAlerts / MapScreen·CapsuleLayer·NavSheet
   ├─ bury/                 묻기: useBuryForm·media / LocationPicker·MediaPicker·VoiceRecorderSheet·VisibilityPicker·LockPicker
   ├─ capsule/              열기: useCapsule / CapsulePage·MemoryCard
   ├─ friends/, profile/, auth/, permissions/
scripts/
├─ e2e-smoke.mjs            배포 백엔드 API 스모크 테스트
├─ ui/                      브라우저 E2E (ui·media·bridge) + 테스트 사진
└─ make-icons.mjs           임시 PWA 아이콘 생성
```

### 디자인을 갈아끼울 때 건드릴 곳

1. `src/styles/tokens.css` 값 교체 (지도 원·안개 색도 여기서 읽음)
2. `src/components/capsule/CapsuleIcon.tsx` + `capsule-icon.css` (지도·목록·열기 화면 모두 이 컴포넌트)
3. `src/components/map/MyLocationDot.tsx`, 각 `features/*/*.css`
4. 상태별 화면(빈 상태·로딩·에러)은 `components/common/States.tsx`, 위치 권한 거부·GPS 오차 큼은 `features/map/NavSheet.tsx`

데이터 훅(`use*.ts`)은 디자인 변경 때 건드리지 않아도 됩니다.

## 화면

| 경로 | 화면 |
|---|---|
| `/login`, `/signup` | 로그인·가입 (가입 직후 → `/permissions`) |
| `/permissions` | 위치·알림·카메라/마이크가 왜 필요한지 + 요청 |
| `/` | 메인 지도 (`?focus=<id>`로 특정 캡슐로 이동) |
| `/capsules/new` | 추억 묻기 |
| `/capsules/:id` | 캡슐 열기 / 다시 보기 |
| `/friends` | 내 아이디, 아이디 검색·팔로우, 친구 목록 |
| `/me` | 통계, 내가 묻은 추억 / 내가 연 추억, 데모 모드 켜기, 로그아웃 |

## 테스트·데모 모드

걸어가지 않고 400 → 200 → 100m 흐름을 확인하는 모드입니다.

- **지도를 길게 누르면**(PC는 오른쪽 클릭) 그 자리가 가상 위치가 되고 데모 모드가 켜집니다. 상단에 주황색 "데모 모드" 바가 뜹니다.
- 하단 시트의 **[데모: 50m 다가가기]**: 가장 가까운 캡슐(안개면 안개 원 중심) 쪽으로 50m 이동.
- [실제 위치]: 가상 위치를 지우고 GPS로. [끄기]: 데모 모드 끄기. `/me`에서도 켜고 끌 수 있습니다.
- 가상 위치는 정확도 5m로 서버에 보냅니다. 묻기 화면도 같은 위치를 씁니다.

## 웹 ↔ 앱 메시지 규약 (안드로이드 웹뷰)

`src/native/bridge.ts`. 모든 메시지는 JSON 문자열. 웹은 `window`와 `document` 둘 다에서 받습니다.

| 방향 | type | 내용 | 웹이 하는 일 / 보내는 때 |
|---|---|---|---|
| 앱 → 웹 | `location` | `coords: { latitude, longitude, accuracy }` | 앱 안에서는 브라우저 geolocation 대신 이것만 씀 |
| 앱 → 웹 | `openCapsule` | `capsuleId` | `/?focus=<id>`로 이동 → 데이터가 오면 지도가 그 캡슐로 이동·선택 |
| 웹 → 앱 | `ready` | — | 웹이 처음 로드됐을 때 |
| 웹 → 앱 | `auth` | `accessToken` (로그아웃이면 `null`) | 로그인·가입·로그아웃 직후, 그리고 토큰을 가진 채 앱이 다시 열렸을 때 |
| 웹 → 앱 | `refreshGeofences` | — | 캡슐을 묻거나 열었을 때 |

`window.ReactNativeWebView`가 있으면 앱 안으로 판단합니다.

## 내가 정한 것들 (기획서와 다르거나 기획서에 없던 것)

| 정한 것 | 이유 |
|---|---|
| **위치 공급자를 context 하나로** (`LocationProvider`), 데모 위치가 앱·브라우저 위치를 덮어쓰는 구조 | 기획서 8장. 지도·묻기·열기가 같은 위치를 쓰므로 데모 모드가 모든 화면에 똑같이 적용됨 |
| 위치 공급자는 **로그인 뒤에만** 켬 | 로그인 화면에서 위치 권한부터 묻지 않게. 가입 직후 권한 안내 화면에서 이유를 먼저 보여줌 |
| 데모 모드는 **길게 누르면 바로 켜짐** (따로 스위치를 켤 필요 없음) + 상단 주황 바로 항상 표시 | 데모 시연 때 한 동작으로 시작. 실수로 켜져도 주황 바가 떠 있어 바로 알 수 있음 |
| **[데모: 50m 다가가기]** 버튼 추가 | 화면 좌표로 정확한 거리를 맞추기 어려워서. 400→200→100m 흐름을 버튼 몇 번으로 재현 |
| 지도의 캡슐 목록 = **known + nearby를 id로 합침, 같은 id면 nearby 우선** | nearby가 최신 단계·거리. known은 거리 무관(내 것·연 것), nearby는 400m 안 발견 중 |
| 정확한 좌표가 있는 캡슐 거리는 **프론트에서 실시간 계산**, FOG는 서버 거리 | 걸을 때 숫자가 바로 바뀌게. FOG는 좌표를 모르니 서버 값(최대 10초/20m마다 갱신) |
| nearby는 **20m 이동 또는 10초**마다 | 기획서 8장 그대로 |
| 단계 배너는 캡슐별 마지막 단계를 **계정별로 기억**, 더 가까운 단계로 올라갈 때만 + 진동 | 기획서 8장 "한 번만". 멀어졌다 다시 오면 다시 알림 (단계가 내려간 것도 기억하므로) |
| 배너가 여러 건이면 **가장 진행된 단계 하나만** (열 수 있음 > 위치 공개 > 발견 N건) | 상단을 한 줄로 유지. 누르면 그 캡슐로 이동 |
| 캡슐 아이콘 4상태를 **모양으로도 구분**: 안개=점선 원+"?", 잠김=둥근 사각+자물쇠, 열 수 있음=육각+흔들림·빛, 열림=원+보낸 사람 첫 글자 (내 것은 초록) | 4장 "색만이 아니라 모양으로도" |
| 캡슐 묶기는 **화면 44px 안**에서, 누르면 2단계 확대. **열 수 있는 캡슐은 묶지 않음** | 가장 중요한 정보가 숫자 뒤에 숨지 않게 |
| 가장자리 화살표는 **발견 중인 캡슐(안개·잠김·열 수 있음)만**, 상단 바·하단 시트를 뺀 영역에 그림 | 내 캡슐·연 캡슐까지 띄우면 화면이 복잡함. 시트 밑에 숨으면 의미가 없어서 |
| 묻기 위치 3가지 중 **기본은 현재 위치**, 핀·장소는 **현재 위치 500m(+GPS 오차 최대 30m) 원** 밖이면 막음 | 서버 규칙과 같게. 지도에 500m 원을 같이 그림 |
| 장소 검색은 **내 위치 기준 2km, 거리순**으로 받고 500m 밖 결과는 회색으로 비활성 | 원 밖이 왜 안 되는지 보이게 |
| 장소명은 **자동으로 채우지 않고**, 장소를 고르면 "‘○○’ 그대로 쓰기" 칩을 보여줌 | 기획서 7장: 카카오 응답을 저장하지 말 것 → 장소명은 사용자가 정함. 한 번 눌러 쓰면 사용자 입력 |
| 사진은 **긴 변 1920px, JPEG 0.8로 줄여서** 올림. 브라우저가 못 여는 형식(예: 크롬의 HEIC)은 원본 | 기획서 8장. 업로드 시간 단축 |
| 업로드는 **파일별 진행률**, 실패하면 **실패한 파일만** 다시 (버튼이 [다시 시도]로 바뀜) | 기획서 12장 리스크 대응 |
| 녹음은 **audio/mp4 우선**, 안 되면 webm. 2분이 되면 자동 정지. 길이는 타이머로 잼 | 기획서 6장. webm은 브라우저가 길이를 못 읽는 경우가 많아서 |
| **시간 잠금(openAt)**을 묻기 화면 "시간 잠금 (선택)"에 넣고, 열기 화면에 카운트다운 | 서버가 이미 지원해서 비용이 작음 (기획서 "여유 있으면") |
| 열기 성공 시 **흔들리다 열리는 연출(0.9초)** 후 카드 | 기획서 4장 연출 포인트의 최소 버전 |
| 묻기 성공 후 **묻히는 연출 → `/?focus=<새 id>`**로 지도 이동 | 내가 묻은 자리를 바로 보여줌 |
| `openCapsule`(앱 알림)도 `?focus=` 경로로 처리 | 데이터·지도가 준비된 뒤 이동해야 해서. 한 경로로 통일 |
| 상태 관리 라이브러리 없이 **context + 작은 훅** | 화면 수가 적고, 디자인 교체 때 의존성을 줄이려고 |
| 401이 오면 **자동 로그아웃** | MVP는 리프레시 토큰이 없음 (JWT 30일) |

## 확인한 것 (2026-11-21 밤, 배포 백엔드 대상)

- `npm run build`(타입 검사 포함) 통과. 단계별 커밋 중 앞쪽 몇 개는 `App.tsx`가 마지막 커밋에 들어가 그 커밋 단독으로는 빌드되지 않습니다. 최종 상태는 통과합니다.
- `npm run test:api` — **44개 통과**: 가입·중복·로그인, 아이디 검색·팔로우·친구, 사진 서명 URL → R2 업로드 → 묻기(질문 잠금), 빈 캡슐 차단, 가상 위치 450/350/150/50m에서 없음/FOG(좌표·묻은 사람 없음)/REVEALED/OPENABLE, 150m 열기 → TOO_FAR, 틀린 답 → 남은 4번, 맞는 답 → 내용·사진 열람, known/me/opened/me/capsules/통계, 600m 핀 → TOO_FAR, 300m 핀 + PIN 잠금 열기, 나만 보기, 음성(mp4·webm) 업로드, 2분 넘는 동영상·사진 6장 차단, 5번 틀리면 LOCKED_OUT(1800초) 그리고 대기 중엔 맞는 답도 막힘, 일부 친구 공개(선택 안 한 친구에게 안 보임).
- `npm run test:ui` — headless Chrome, 실제 카카오맵·배포 백엔드·R2:
  - 화면 가입 → 권한 안내 → 지도(카카오맵 로드, 내 위치) → 친구 검색·팔로우 → 묻기(사진 첨부·미리보기, 질문 잠금 날짜 6칸, 카카오 장소 검색 15건) → 지도에 MINE 아이콘
  - 친구 계정: 450m 표시 없음 → 330m 안개 + 배너 → 지도를 끌면 가장자리 화살표(시트에 안 가려짐) → [내 위치]로 복귀 → 길게 눌러 데모 모드 → 50m씩: "정확한 위치" 배너 → "열 수 있어요" 배너·빛나는 아이콘 → [열기] → 틀린 답 "남은 기회 4번" → 맞는 답 → 카드(사진 로드, 글) → 지도 OPENED → 내 정보 목록 → 새로고침해도 로그인 유지
  - 동영상: 3초 MP4 선택 → 길이 읽기 → R2 업로드 → 묻기 → 재생 메타데이터 로드
  - 앱 메시지 규약: `ready`, 로그인 시 `auth(token)`, `location` 메시지로 위치(브라우저 geolocation 안 씀), 잘못된 메시지 무시, `openCapsule` → 지도 이동·선택(다른 화면에 있을 때도), 로그아웃 시 `auth(null)`
- `npm run preview`(4173)에서도 `APP_URL=http://localhost:4173`으로 `test:ui` 세 묶음 모두 통과 (프록시 없이 백엔드·R2 직접)
- **배포 주소**(`APP_URL=https://moit.smthon.workers.dev`)에서 `test:ui` 세 묶음 모두 통과: 카카오맵 로드, 백엔드·R2 CORS, 가입 → 묻기 → 발견 → 열기, 동영상 업로드·재생, 앱 메시지 규약
- `npm run test:voice` — Chrome 창 + 실제 마이크: 녹음 → 미리듣기 → 담기 → R2 업로드 → 묻기 → 추억 카드 재생

### 확인하지 못한 것 (실기기 필요)

- **음성 녹음**: PC Chrome(실제 마이크)에서는 `npm run test:voice`로 녹음 → 미리듣기 → 담기 → R2 업로드 → 묻기 → 추억 카드 재생까지 확인했습니다. 폰(iOS Safari의 audio/mp4, 안드로이드 웹뷰)은 아직 확인 못 했습니다.
- 아이폰 Safari PWA·안드로이드 웹뷰 실기기, HEIC 사진, 아이폰↔안드로이드 교차 재생, 실제 걷기
- 사진 5장 / 2분 동영상처럼 큰 파일의 업로드 시간

## 남은 일 · TODO

- [x] Cloudflare Workers 배포 (https://moit.smthon.workers.dev), 카카오·백엔드 CORS·R2 CORS 등록
- [ ] 아이폰은 HTTPS에서만 위치·카메라·마이크가 동작 → 배포 주소로 테스트
- [ ] 4단계 디자인: 토큰 값, 캡슐 아이콘 4종, 애니메이션(묻히기·단계 변화·흔들림·열리기), 빈 상태·권한 거부 화면
- [ ] PWA 아이콘은 임시(`scripts/make-icons.mjs`가 만든 단색 아이콘)
- [ ] 장소 검색 결과 페이지 넘기기 (지금은 첫 15건)
- [ ] 단계 배너는 앱이 켜져 있을 때만 (웹 푸시는 "여유 있으면" 범위라 안 함)
- [ ] `npm audit`의 moderate 4건은 빌드 도구(vite-plugin-pwa → workbox-build → minimatch)에만 있고 배포 코드에는 안 들어감. 고치려면 PWA 플러그인을 내려야 해서 그대로 둠
- [ ] 자주 쓰는 친구 묶음, QR 친구 추가, 24시간 이내 수정은 안 함 (기획서 "여유 있으면")

## 테스트 계정 정리

테스트로 만든 계정은 모두 아이디가 `test_`로 시작합니다 (`test_a_*`, `test_b_*`, `test_c_*`, `test_ui_*`, `test_media_*`, `test_app_*`, `test_voice_*`, `test_cors_*`). 비밀번호는 모두 `test-password-123`. 캡슐·팔로우·열람 기록은 `ON DELETE CASCADE`라 사용자만 지우면 같이 지워집니다.

```sql
DELETE FROM users WHERE login_id LIKE 'test\_%';
```

R2에 올라간 테스트 파일(작은 이미지·가짜 음성/동영상)은 DB에서 지워도 버킷에 남습니다. 필요하면 버킷에서 직접 지우세요.
