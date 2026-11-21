# 아침 체크리스트

밤사이 만든 웹 프론트를 확인하는 순서입니다. 자세한 설명은 README.md.

## 1. 5분 확인 (PC)

- [ ] `cd web && npm install && npm run dev` → http://localhost:5173
- [ ] 가입 → 권한 안내 → [지도로 가기] → 카카오맵과 내 위치 원(400/200/100m)이 보임
- [ ] 다른 브라우저(시크릿 창)에서 두 번째 계정 가입 → `/friends`에서 서로 아이디로 팔로우 → 친구 목록에 나타남
- [ ] 첫 계정으로 [＋ 묻기] → 글 + 사진 1장 + 잠금 "질문" → [여기에 묻기] → 묻히는 연출 후 지도에 초록 캡슐
- [ ] 두 번째 계정 지도에서 **오른쪽 클릭**(폰은 길게 누르기)으로 캡슐에서 400m쯤 떨어진 곳 지정 → 주황 "데모 모드" 바
- [ ] [데모: 50m 다가가기]를 반복 → 안개 + "발견" 배너 → "정확한 위치" 배너 → "열 수 있어요" 배너
- [ ] [열기] → 틀린 답(남은 기회 표시) → 맞는 답 → 추억 카드(사진·글)
- [ ] `/me` → "내가 연 추억"에 보임. 첫 계정 `/me`에는 "1명이 열었어요"

## 2. 자동 테스트 (선택)

- [ ] `npm run build` 통과
- [ ] `npm run test:api` → 44개 통과 (배포 백엔드에 test_ 계정을 새로 만듦)
- [ ] `npm run dev` 켠 상태에서 `npm run test:ui` → 세 묶음 모두 "실패 0개" (스크린샷: `.scratch/shots/`)
- [ ] `npm run test:voice` → Chrome 창이 뜨고 실제 마이크로 3초 녹음, "실패 0개"

## 3. 결정해 줄 것 / 검토할 것

- [ ] README "내가 정한 것들" 표 훑어보기. 특히 **데모 모드가 길게 누르면 바로 켜지는 것**, **장소명을 자동으로 채우지 않는 것**(카카오 데이터 저장 제약)
- [ ] 디자인 단계에서 바꿀 파일: `src/styles/tokens.css`, `src/components/capsule/CapsuleIcon.tsx`

## 4. GitHub 레포 만든 뒤

- [x] `https://github.com/MOIT-SMTHON/web`에 push 완료 (기록 전체에서 `.env`·키·토큰 없음 확인)

## 5. 배포 전에 (2단계)

- [ ] Cloudflare Workers에 레포 연결: Project name `moit`, 빌드 `npm run build`, **빌드** 변수 `VITE_API_BASE_URL`·`VITE_KAKAO_JS_KEY` (README "배포 (Cloudflare Workers)")
- [ ] `https://moit.<서브도메인>.workers.dev`를 **카카오 사이트 도메인 · 백엔드 `CORS_ALLOWED_ORIGINS` · R2 버킷 CORS(PUT·GET)** 세 곳에 추가 — `CORS_ALLOWED_ORIGINS`는 따옴표 없이 쉼표로만
- [ ] 폰(HTTPS 배포 주소)에서 **음성 녹음** 확인 — PC Chrome에서는 `npm run test:voice`로 확인함
- [ ] 아이폰에서 찍은 사진(HEIC)·동영상·음성이 안드로이드에서, 반대로도 재생되는지
- [ ] 앱 껍데기 담당에게 README의 "웹 ↔ 앱 메시지 규약" 표 전달

## 6. 정리

- [ ] 테스트 계정 지우기: `DELETE FROM users WHERE login_id LIKE 'test\_%';` (README "테스트 계정 정리")
