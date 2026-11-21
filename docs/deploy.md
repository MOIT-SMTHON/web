# 배포 (Cloudflare Workers)

GitHub 레포(`MOIT-SMTHON/web`)를 Cloudflare **Workers**(정적 자산)에 연결해 `main`에 push할 때마다 자동 배포합니다. 설정은 레포의 `wrangler.jsonc`에 있습니다(빌드 결과 `dist`를 올리고, 없는 경로는 `index.html`로 보내는 SPA 라우팅).

## 처음 한 번 설정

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

## 배포 주소 등록 (세 곳 모두)

배포 주소 `https://moit.smthon.workers.dev`는 세 곳에 모두 등록돼 있습니다(2026-11-21 확인). 커스텀 도메인 등 주소가 늘면 세 곳에 똑같이 추가하세요.

| 어디 | 무엇 |
|---|---|
| 카카오디벨로퍼스 → 앱 → 플랫폼 → Web 사이트 도메인 | 배포 주소 |
| 백엔드 배포 서버 환경 변수 `CORS_ALLOWED_ORIGINS` | 기존 값 뒤에 `,<배포 주소>` (**따옴표 없이 쉼표로만**) 후 재시작 |
| R2 버킷 → Settings → CORS policy | `AllowedOrigins`에 같은 주소 추가 (`PUT`·`GET` 허용) |

- 주소 끝에 `/`를 붙이지 않습니다. 커스텀 도메인을 붙이면 그 도메인도 세 곳에 추가합니다.

## 배포 후 확인

1. 배포 주소 접속 → 로그인 → 지도가 보임 (안 보이면 카카오 도메인 또는 빌드 변수)
2. 개발자 도구 콘솔에 CORS 에러가 없음 (있으면 `CORS_ALLOWED_ORIGINS`)
3. 사진 1장 묻기 성공 (업로드에서 막히면 R2 CORS)
4. 주소창에 `/me`를 직접 치고 새로고침 → 화면이 열림
5. **폰에서** 위치·카메라·마이크(음성 녹음) 권한 → HTTPS라 동작해야 함. 아이폰은 Safari 공유 → "홈 화면에 추가"로 PWA 설치 확인
