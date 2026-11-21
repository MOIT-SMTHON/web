/**
 * 브라우저 E2E: 프로필 개편 + "추억은 근처에서 갑자기 발견" 정책.
 *   A·B 친구, C는 둘 다와 친구(함께 아는 친구), E는 B만 팔로우.
 *   A가 시간 잠금 추억(3시간 뒤)과 보통 추억을 묻음 →
 *   B 지도·nearby에 시간 잠금 추억 없음 / A 지도엔 "○월 ○일 ○시부터 친구에게 보여요" /
 *   B가 본 A 프로필: 추억 수 없음(팔로워·팔로잉만), 함께 아는 친구 C, 소개 글 / A 내 프로필: 추억 2 /
 *   B가 E 맞팔로우 → 팔로워에서 삭제 / 친구 목록 → 프로필 / QR 주소 /add/아이디 → /u/아이디 /
 *   설정: 알림 두 가지 / 묻기 화면 시간 잠금 안내 문구.
 * `npm run dev` 켠 상태에서 실행. 계정은 test_로 시작한다.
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
const P = { lat: 37.5446, lng: 127.0559 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (c, l, x = '') => { log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const PW = 'test-password-123';
const sfx = Date.now().toString(36).slice(-5);
const ids = { a: `test_pf_a_${sfx}`, b: `test_pf_b_${sfx}`, c: `test_pf_c_${sfx}`, e: `test_pf_e_${sfx}` };

const call = async (path, token, opts = {}) => {
  const r = await fetch(API + path, { method: opts.method ?? 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const signup = (loginId, nickname) => call('/auth/signup', null, { method: 'POST', body: { loginId, password: PW, nickname } });
const befriend = async (x, y) => {
  await call(`/follows/${y.user.id}`, x.accessToken, { method: 'POST' });
  await call(`/follows/${x.user.id}`, y.accessToken, { method: 'POST' });
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
async function as(id, pos = P) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 360, height: 780 });
  await page.setGeolocation({ latitude: pos.lat, longitude: pos.lng, accuracy: 8 });
  page.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 200)));
  page.on('dialog', (d) => void d.accept());
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginId', id);
  await page.type('#password', PW);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '로그인').click());
  await page.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  return page;
}
const text = (page) => page.evaluate(() => document.body.innerText);
const waitText = (page, t, timeout = 10000) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, t).then(() => true, () => false);
const clickText = (page, sel, t) => page.evaluate((sel, t) => {
  const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(t) && !e.disabled);
  if (el) el.click();
  return !!el;
}, sel, t);
const stats = (page) => page.$$eval('.profile-stat', (els) => els.map((e) => e.querySelector(':scope > span').textContent + '=' + e.querySelector('strong').firstChild.textContent));
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });

try {
  const a = await signup(ids.a, '프로필A'), b = await signup(ids.b, '프로필B'), c = await signup(ids.c, '프로필C'), e = await signup(ids.e, '프로필E');
  await befriend(a, b);
  await befriend(a, c);
  await befriend(b, c);
  await call(`/follows/${b.user.id}`, e.accessToken, { method: 'POST' }); // E → B (B는 아직 안 함)
  await call('/me', a.accessToken, { method: 'PATCH', body: { bio: '성수동 산책 좋아해요' } });
  const openAt = new Date(Date.now() + 3 * 3600e3).toISOString();
  const locked = await call('/capsules', a.accessToken, { method: 'POST', body: { lat: P.lat, lng: P.lng, accuracy: 5, location: { source: 'CURRENT' }, placeName: '시간잠금 장소', body: '세 시간 뒤에', visibility: 'FRIENDS', lock: { type: 'NONE' }, openAt } });
  const normal = await call('/capsules', a.accessToken, { method: 'POST', body: { lat: P.lat, lng: P.lng, accuracy: 5, location: { source: 'PIN', lat: P.lat + 0.0005, lng: P.lng }, placeName: '보통 장소', body: '바로', visibility: 'FRIENDS', lock: { type: 'NONE' } } });
  check(locked?.id && normal?.id, `A가 시간 잠금(${locked?.id})·보통(${normal?.id}) 추억을 묻음`);

  log('[1] B: 시간 잠금 추억은 지도에 없음 (그 자리에 서 있어도)');
  const nb = await call(`/capsules/nearby?lat=${P.lat}&lng=${P.lng}&accuracy=5`, b.accessToken);
  check(!nb.capsules.some((x) => x.id === locked.id) && nb.capsules.some((x) => x.id === normal.id), '서버: B nearby에 보통 추억만', JSON.stringify(nb.capsules.map((x) => x.id)));
  const B = await as(ids.b);
  await sleep(3000);
  const bSheet = await B.$eval('.nav-sheet', (el) => el.innerText).catch(() => '');
  check(!bSheet.includes('시간잠금 장소'), 'B 지도 하단 시트에 시간 잠금 추억 없음', bSheet.slice(0, 200));
  await B.goto(`${APP}/capsules/${locked.id}`, { waitUntil: 'networkidle0' });
  await sleep(2500);
  const bDetail = await text(B);
  check(!bDetail.includes('세 시간 뒤에') && !bDetail.includes('열리기까지'), 'B가 주소로 들어가도 내용·남은 시간 안 보임', bDetail.slice(0, 200));

  log('[2] A: 내 시간 잠금 추억에 "○월 ○일 ○시부터 친구에게 보여요"');
  const A = await as(ids.a);
  await A.goto(`${APP}/?focus=${locked.id}`, { waitUntil: 'networkidle0' });
  const d = new Date(openAt);
  const expect = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  check(await waitText(A, '부터 친구에게 보여요', 12000) && (await text(A)).includes(expect), `지도 하단 시트: "${expect} …부터 친구에게 보여요"`, (await A.$eval('.nav-sheet', (el) => el.innerText).catch(() => '')).slice(0, 200));
  await shot(A, 'pf-01-a-map-locked');
  const mineList = await call('/me/capsules', a.accessToken);
  const known = await call('/capsules/known', a.accessToken);
  check(mineList.capsules.some((x) => x.id === locked.id && x.openAt), '서버: /me/capsules에 openAt');
  check(!!(await call(`/capsules/${locked.id}`, a.accessToken)).openAt, '서버: /capsules/{id}에 openAt');
  check(known.capsules.some((x) => x.id === locked.id && x.stage === 'MINE' && x.openAt), '서버: /capsules/known MINE에 openAt');
  await A.goto(`${APP}/capsules/${locked.id}`, { waitUntil: 'networkidle0' });
  check(await waitText(A, '부터 친구에게 보여요'), '추억 상세에도 표시');
  // 멀리(약 5km) 있을 때: nearby엔 없고 known만으로 하단 시트에 표시
  const AFar = await as(ids.a, { lat: P.lat + 0.045, lng: P.lng });
  await AFar.goto(`${APP}/?focus=${locked.id}`, { waitUntil: 'networkidle0' });
  check(await waitText(AFar, '부터 친구에게 보여요', 12000), '멀리 있어도 지도 하단 시트에 표시', (await AFar.$eval('.nav-sheet', (el) => el.innerText).catch(() => '')).slice(0, 200));
  await AFar.browserContext().close();
  await A.goto(`${APP}/`, { waitUntil: 'networkidle0' });

  log('[3] A 내 프로필: 추억 2 · 팔로워 2 · 팔로잉 2, 격자');
  await A.waitForFunction(() => !document.querySelector('.capsule-intro'), { timeout: 10000 }); // 로그인 연출이 끝난 뒤
  await A.click('a.tab-bar-item[href="/me"]');
  await A.waitForFunction(() => location.pathname === '/me');
  await A.waitForSelector('.profile-stat');
  const aStats = await stats(A);
  check(JSON.stringify(aStats) === JSON.stringify(['추억=2', '팔로워=2', '팔로잉=2']), '내 프로필 숫자 3칸 (추억 보임)', JSON.stringify(aStats));
  check((await text(A)).includes('성수동 산책 좋아해요'), '소개 글');
  await A.waitForSelector('.capsule-grid .grid-tile');
  check((await A.$$('.capsule-grid .grid-tile')).length === 2, '묻은 추억 격자 2칸');
  const tiles = await A.$$eval('.capsule-grid .grid-tile', (els) => els.map((e) => ({ label: e.getAttribute('aria-label') ?? '', hourglass: e.querySelector('.grid-tile-badges')?.textContent.includes('⏳') ?? false })));
  const lockedTile = tiles.find((t) => t.label.startsWith('시간잠금 장소')), normalTile = tiles.find((t) => t.label.startsWith('보통 장소'));
  check(lockedTile?.hourglass && lockedTile.label.includes('부터 친구에게 보여요') && normalTile && !normalTile.hourglass, '격자: 시간 잠금 추억만 ⏳', JSON.stringify(tiles));
  await shot(A, 'pf-02-a-me');

  log('[4] B가 본 A 프로필: 추억 수 없음, 함께 아는 친구, 친구 ✓');
  await B.goto(`${APP}/friends`, { waitUntil: 'networkidle0' });
  await B.waitForSelector('a.user-link');
  await B.evaluate((id) => [...document.querySelectorAll('a.user-link')].find((x) => x.getAttribute('href') === `/u/${id}`).click(), ids.a);
  await B.waitForFunction((id) => location.pathname === `/u/${id}`, {}, ids.a);
  check(true, '친구 목록에서 누르면 프로필로');
  await B.waitForSelector('.profile-stat');
  const bView = await stats(B);
  check(JSON.stringify(bView) === JSON.stringify(['팔로워=2', '팔로잉=2']), '다른 사람 프로필은 팔로워·팔로잉만 (추억 수 없음)', JSON.stringify(bView));
  const bt = await text(B);
  check(!/추억\s*\d|묻은 추억|못 찾은/.test(bt.replace('내가 연', '')), '"추억 N개"·"못 찾은 추억" 같은 문구 없음', bt.slice(0, 300));
  check(bt.includes('프로필C님과 함께 아는 친구'), '함께 아는 친구: 프로필C', bt.slice(0, 300));
  check(bt.includes('성수동 산책 좋아해요'), 'A의 소개 글');
  check(await B.evaluate(() => [...document.querySelectorAll('.profile-actions button')].some((x) => x.textContent.includes('친구 ✓'))), '친구 ✓ 버튼');
  await clickText(B, 'button.mutual-line', '');
  await B.waitForSelector('.sheet[aria-label="함께 아는 친구"] a.user-link');
  check((await B.$$eval('.sheet a.user-link', (els) => els.map((x) => x.textContent))).join().includes('프로필C'), '함께 아는 친구 목록 시트');
  await shot(B, 'pf-03-b-sees-a');
  await B.keyboard.press('Escape');

  log('[5] B: E 맞팔로우 → 팔로워에서 삭제');
  await B.goto(`${APP}/u/${ids.e}`, { waitUntil: 'networkidle0' });
  await B.waitForSelector('.profile-actions button');
  check((await text(B)).includes('나를 팔로우하고 있어요'), 'E가 나를 팔로우 중 안내');
  await clickText(B, '.profile-actions button', '맞팔로우');
  check(await waitText(B, '친구 ✓'), '맞팔로우 → 친구 ✓');
  check((await call(`/users/search?loginId=${ids.e}`, b.accessToken)).friend, '서버: B·E 친구');
  await clickText(B, 'button', '팔로워에서 삭제'); // confirm은 자동 수락
  check(await waitText(B, '팔로우했어요'), '삭제 → 친구 끊김, "팔로우했어요" 상태');
  const eNow = await call(`/users/search?loginId=${ids.b}`, e.accessToken);
  check(!eNow.iFollow && eNow.followsMe, '서버: E → B 팔로우 끊김 (B → E는 유지)', JSON.stringify(eNow));
  const eStats = await stats(B);
  check(eStats.includes('팔로잉=0'), 'E의 팔로잉 수 바로 줄어듦', JSON.stringify(eStats));

  log('[6] QR 주소 /add/아이디 → /u/아이디');
  await B.goto(`${APP}/add/${ids.a}`, { waitUntil: 'networkidle0' });
  await B.waitForFunction((id) => location.pathname === `/u/${id}`, { timeout: 8000 }, ids.a).then(() => check(true, '/add → /u 로'), () => check(false, '/add → /u 로', B.url()));

  log('[7] 설정: 알림 두 가지');
  await B.goto(`${APP}/settings`, { waitUntil: 'networkidle0' });
  await B.waitForSelector('button[role=switch]:not([disabled])');
  const labels = await B.$$eval('[id^="noti-"]', (els) => els.map((x) => x.textContent));
  check(labels.length === 2 && !labels.join().includes('새 추억'), '알림 설정: 팔로우, 내 추억을 엶 두 가지', JSON.stringify(labels));
  check((await text(B)).includes('로그아웃'), '로그아웃은 설정에');

  log('[8] 묻기 화면 시간 잠금 안내');
  await A.goto(`${APP}/capsules/new`, { waitUntil: 'networkidle0' });
  await A.evaluate(() => { const d = document.querySelector('details.time-lock'); if (d) d.open = true; });
  const tl = await A.$eval('details.time-lock', (el) => el.innerText);
  check(tl.includes('친구에게 보이지 않아요') && tl.includes('지도에도 안 나타나요') && !tl.includes('남은 시간이 보여요'), '시간 잠금 안내 문구', tl);

  log('[9] 권한 안내: "새 추억을 묻거나" 문구 없음');
  await A.goto(`${APP}/permissions`, { waitUntil: 'networkidle0' });
  const pm = await text(A);
  check(!pm.includes('새 추억을 묻') && pm.includes('팔로우하거나 친구가 내 추억을 열면'), '알림 설명 문구', pm.slice(0, 400));
} catch (e) {
  fails++;
  log('  ✗ 예외', e.message);
} finally {
  await browser.close();
}
log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
