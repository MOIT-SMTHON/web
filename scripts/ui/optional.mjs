/**
 * 브라우저 E2E: "여유 있으면" 기능 — 프로필 사진·닉네임, 내 QR, 친구 묶음, 직접 쓴 질문 잠금으로 열기,
 * 24시간 이내 수정, QR 링크(/add/아이디)로 로그인 후 돌아와 팔로우.
 * `npm run dev` 켠 상태에서 실행. 새 API가 배포 전이면 API_URL=http://localhost:8080/api 로 로컬 서버를 가리킨다.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = process.env.SHOTS_DIR ?? `${HERE}../../.scratch/shots`;
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(`${HERE}../../.env`, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = (process.env.API_URL ?? env.VITE_API_BASE_URL).replace(/\/+$/, '');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const P = { lat: 37.5512, lng: 126.9882 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (c, l, x = '') => { log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const PW = 'test-password-123';
const sfx = Date.now().toString(36).slice(-5);
const idA = `test_opt_a_${sfx}`, idB = `test_opt_b_${sfx}`, idC = `test_opt_c_${sfx}`;

const call = async (path, token, opts = {}) => {
  const r = await fetch(API + path, { method: opts.method ?? 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const signup = (loginId, nickname) => call('/auth/signup', null, { method: 'POST', body: { loginId, password: PW, nickname } });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
async function newPage(pos = { latitude: P.lat, longitude: P.lng, accuracy: 8 }) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.setGeolocation(pos);
  page.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 300)));
  page.on('dialog', async (d) => { await d.accept(d.type() === 'prompt' ? '대학 동기' : undefined); });
  return page;
}
const clickText = async (page, tag, t) => {
  const ok = await page.evaluate((tag, t) => {
    const el = [...document.querySelectorAll(tag)].find((e) => e.textContent.trim().includes(t) && !e.disabled);
    if (el) { el.click(); return true; } return false;
  }, tag, t);
  if (!ok) throw new Error(`no ${tag} with text ${t}`);
};
const hasText = (page, t) => page.evaluate((t) => document.body.innerText.includes(t), t);
const waitText = (page, t, timeout = 10000) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, t);
const login = async (page, id) => {
  await page.waitForSelector('#loginId');
  await page.$eval('#loginId', (e) => { e.value = ''; });
  await page.type('#loginId', id); await page.type('#password', PW);
  await clickText(page, 'button', '로그인');
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });

try {
  const a = await signup(idA, '옵션A'), b = await signup(idB, '옵션B'), c = await signup(idC, '옵션C');
  await call(`/follows/${b.user.id}`, a.accessToken, { method: 'POST' });
  await call(`/follows/${a.user.id}`, b.accessToken, { method: 'POST' });

  log('[A] 프로필: 사진·닉네임·QR');
  const A = await newPage();
  await A.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await login(A, idA);
  await A.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  await A.goto(`${APP}/me`, { waitUntil: 'networkidle0' });
  await clickText(A, 'button', '프로필 편집');
  const input = await A.waitForSelector('.sheet input[type=file][accept="image/*"]');
  await input.uploadFile(`${HERE}fixture.jpg`);
  await A.waitForSelector('.avatar-btn img.avatar', { timeout: 20000 });
  check(true, '프로필 사진 올리기 → 사진 표시');
  const me1 = await call('/me', a.accessToken);
  check(!!me1.profileImageUrl, '서버에도 프로필 사진 저장');
  const imgOk = await A.waitForFunction(() => { const i = document.querySelector('.avatar-btn img.avatar'); return i && i.complete && i.naturalWidth > 0; }, { timeout: 15000 }).then(() => true, () => false);
  check(imgOk, '프로필 사진이 실제로 불러와짐 (R2 서명 URL)');
  await clickText(A, 'button', '닉네임');
  await A.$eval('input[aria-label="닉네임"]', (e) => { e.select(); });
  await A.type('input[aria-label="닉네임"]', '새이름A');
  await clickText(A, 'button', '저장');
  await waitText(A, '새이름A');
  check((await call('/me', a.accessToken)).nickname === '새이름A', '닉네임 바꾸기');
  await A.goto(`${APP}/friends/add`, { waitUntil: 'networkidle0' });
  await clickText(A, 'button', '내 QR 보기');
  await A.waitForSelector('.qr-img svg', { timeout: 5000 });
  check(true, '내 QR 표시');
  await shot(A, 'opt-01-profile');
  await A.goto(`${APP}/me`, { waitUntil: 'networkidle0' });
  await clickText(A, 'button', '프로필 편집');
  await A.waitForSelector('.sheet .avatar-btn');
  await clickText(A, 'button', '프로필 사진 지우기');
  await A.waitForFunction(() => !document.querySelector('.avatar-btn img'), { timeout: 8000 });
  check(!(await call('/me', a.accessToken)).profileImageUrl, '프로필 사진 지우기');

  log('[A] 친구 묶음');
  await A.goto(`${APP}/friends`, { waitUntil: 'networkidle0' });
  await clickText(A, 'button', '+ 새 묶음');
  await A.waitForSelector('.sheet input[type=checkbox]');
  await A.click('.sheet input[type=checkbox]');
  await clickText(A, '.sheet button', '1명 선택');
  // 안내 문구에도 "대학 동기"가 있어서 묶음 카드 제목을 기다린다
  await A.waitForFunction(() => [...document.querySelectorAll('li.card strong')].some((e) => e.textContent === '대학 동기'), { timeout: 10000 });
  const { groups } = await call('/friend-groups', a.accessToken);
  check(groups.length === 1 && groups[0].members[0].id === b.user.id, '새 묶음 저장 (이름 + 친구)', JSON.stringify(groups).slice(0, 300));
  await shot(A, 'opt-02-groups');

  log('[A] 묻기 화면: 직접 질문 잠금 + 묶음으로 친구 고르기');
  await A.goto(`${APP}/capsules/new`, { waitUntil: 'networkidle0' });
  await sleep(1000);
  await A.type('#body', '직접 질문 테스트');
  await clickText(A, 'button', '일부 친구');
  await A.waitForSelector('.group-chips .chip-btn');
  await A.click('.group-chips .chip-btn');
  check(await A.$eval('.sheet', (s) => s.querySelector('input[type=checkbox]').checked), '묶음 칩 → 묶음 친구 한 번에 선택');
  await clickText(A, '.sheet button', '1명 선택');
  await clickText(A, 'button', '직접 질문');
  await A.type('input[aria-label="직접 쓰는 질문"]', '우리 첫 여행지는?');
  await A.type('input[aria-label="직접 쓴 질문 답"]', '제주 도');
  await shot(A, 'opt-03-bury');
  await A.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('묻기')).pop().click());
  await A.waitForFunction(() => location.search.includes('focus='), { timeout: 30000 });
  const capId = Number(new URL(A.url()).searchParams.get('focus'));
  check(capId > 0, `직접 질문 캡슐 묻기 (id ${capId})`);

  log('[B] 직접 쓴 질문으로 열기');
  const B = await newPage({ latitude: P.lat + 30 / 111320, longitude: P.lng, accuracy: 8 });
  await B.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await login(B, idB);
  await B.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  await B.goto(`${APP}/capsules/${capId}`, { waitUntil: 'networkidle0' });
  await waitText(B, '우리 첫 여행지는?', 20000);
  check(true, '열기 화면에 직접 쓴 질문 표시');
  await B.type('input[aria-label="우리 첫 여행지는? 답"]', '부산');
  await clickText(B, 'button', '열기');
  await waitText(B, '남은 기회 4번');
  check(true, '틀린 답 → 남은 기회 4번');
  await B.type('input[aria-label="우리 첫 여행지는? 답"]', '  제주도 ');
  await clickText(B, 'button', '열기');
  await waitText(B, '직접 질문 테스트', 10000);
  check(true, '띄어쓰기 달라도 맞는 답 → 열림');
  await shot(B, 'opt-04-opened');

  log('[A] 24시간 이내 수정');
  await A.goto(`${APP}/capsules/${capId}`, { waitUntil: 'networkidle0' });
  await waitText(A, '우리 첫 여행지는?');
  check(await hasText(A, '남음'), '내 캡슐: [고치기 · N 남음] 버튼, 잠금 질문 표시');
  await clickText(A, 'button', '고치기');
  await A.$eval('#edit-body', (e) => e.select());
  await A.type('#edit-body', '고친 글입니다');
  await A.type('#edit-place', '남산');
  await clickText(A, 'button', '친구 전체');
  await clickText(A, 'button', '저장');
  await waitText(A, '고친 글입니다');
  const after = await call(`/capsules/${capId}`, a.accessToken);
  check(after.body === '고친 글입니다' && after.placeName === '남산' && after.visibility === 'FRIENDS', '수정 저장 (글·장소명·공개 범위)');
  await shot(A, 'opt-05-edited');

  log('[C] QR 링크 → 로그인 → 돌아와서 팔로우');
  const C = await newPage();
  await C.goto(`${APP}/add/${idA}`, { waitUntil: 'networkidle0' });
  await C.waitForFunction(() => location.pathname === '/login', { timeout: 8000 });
  await login(C, idC);
  await C.waitForFunction((p) => location.pathname === p, { timeout: 10000 }, `/u/${idA}`);
  check(true, '로그인 후 /add/아이디 → 그 사람 프로필(/u/아이디)로');
  await waitText(C, '새이름A');
  await clickText(C, 'button', '팔로우');
  await waitText(C, '팔로우했어요');
  const st = await call(`/users/search?loginId=${idA}`, c.accessToken);
  check(st.iFollow, 'QR 화면에서 팔로우');
  await shot(C, 'opt-06-add');
} catch (e) {
  fails++;
  log('  ✗ 예외', e.message);
} finally {
  await browser.close();
}
log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
