/**
 * 브라우저 E2E (headless Chrome): 가입 → 친구 → 묻기(사진·질문 잠금·장소 검색) → 발견(실제 위치 → 데모 모드 50m씩) → 열기(틀린 답·맞는 답) → 목록.
 * 준비: `npm run dev`(5173)를 켠 상태에서 `npm run test:ui`. 계정은 test_ui_로 시작.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const WEBDIR = `${HERE}../..`;
const PHOTO = `${HERE}fixture.jpg`;
const OUT = process.env.SHOTS_DIR ?? `${HERE}../../.scratch/shots`;
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(`${WEBDIR}/.env`, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = env.VITE_API_BASE_URL.replace(/\/+$/, '');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const P = { lat: 37.5512, lng: 126.9882 };
const north = (m) => ({ latitude: P.lat + m / 111320, longitude: P.lng, accuracy: 8 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (c, l, x = '') => { log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };

const suffix = Date.now().toString(36).slice(-5);
const idA = `test_ui_a_${suffix}`, idB = `test_ui_b_${suffix}`, PW = 'test-password-123';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--use-fake-ui-for-media-stream'] });
async function newPage(pos) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation', 'notifications']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.setGeolocation(pos);
  page.on('console', (m) => { if (m.type() === 'error') log('    [console.error]', m.text().slice(0, 200)); });
  page.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 300)));
  return page;
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent).catch(() => null);
const clickText = async (page, tag, t) => {
  const ok = await page.evaluate((tag, t) => {
    const el = [...document.querySelectorAll(tag)].find((e) => e.textContent.trim().includes(t) && !e.disabled);
    if (el) { el.click(); return true; } return false;
  }, tag, t);
  if (!ok) throw new Error(`no ${tag} with text ${t}`);
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

try {
  // ---- A: 가입 (UI) ----
  log('[A] 가입');
  const A = await newPage(north(0));
  await A.goto(`${APP}/signup`, { waitUntil: 'networkidle0' });
  await A.type('#loginId', idA); await A.type('#password', PW); await A.type('#nickname', '유아이A');
  await clickText(A, 'button', '가입하기');
  await A.waitForFunction(() => location.pathname === '/permissions', { timeout: 10000 });
  check(true, '가입 → 권한 안내');
  await shot(A, '01-permissions');
  await clickText(A, 'button', '지도로 가기');
  await A.waitForSelector('.kmap-canvas > div', { timeout: 15000 });
  await sleep(1500);
  check(await A.evaluate(() => !!window.kakao?.maps), '카카오맵 로드 (localhost:5173 도메인)');
  check(!!(await A.$('.me-dot')), '내 위치 점 표시');
  // ?demo=1 없이 들어온 A에게는 데모 기능이 안 보이고, 길게 눌러도 안 켜짐
  const demoChipA = await A.evaluate(() => [...document.querySelectorAll('.map-top button')].some((b) => b.textContent.trim() === '데모'));
  {
    const r = await A.$eval('.kmap-canvas', (e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2 + 40, y: b.top + b.height / 2 - 60 }; });
    await A.mouse.move(r.x, r.y); await A.mouse.down(); await sleep(900); await A.mouse.up();
  }
  await sleep(300);
  check(!demoChipA && !(await A.$('.demo-bar')), '?demo=1 없이: 데모 버튼 없음, 길게 눌러도 데모 모드 안 켜짐');
  await shot(A, '02-map-A');

  // ---- B: API 가입, 서로 팔로우 ----
  const sb = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: idB, password: PW, nickname: '유아이B' }) })).json();
  log('[A] 친구 화면에서 B 팔로우');
  await A.goto(`${APP}/friends/add`, { waitUntil: 'networkidle0' });
  await A.type('input[aria-label="친구 아이디"]', idB);
  await clickText(A, 'button', '찾기');
  await A.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('팔로우')), { timeout: 8000 });
  await clickText(A, 'button', '팔로우');
  await A.waitForFunction(() => document.body.textContent.includes('팔로우 중'), { timeout: 8000 });
  check(true, 'A → B 팔로우');
  const meA = await (await fetch(`${API}/users/search?loginId=${idA}`, { headers: { Authorization: `Bearer ${sb.accessToken}` } })).json();
  await fetch(`${API}/follows/${meA.id}`, { method: 'POST', headers: { Authorization: `Bearer ${sb.accessToken}` } });
  await A.goto(`${APP}/friends?tab=friends`, { waitUntil: 'networkidle0' });
  await sleep(800);
  check((await A.evaluate(() => document.body.textContent)).includes('유아이B'), '친구 목록에 B');
  await shot(A, '03-friends');

  // ---- A: 묻기 (사진 + 질문 잠금) ----
  log('[A] 묻기');
  await A.goto(`${APP}/capsules/new`, { waitUntil: 'networkidle0' });
  await A.waitForSelector('.bury-map .kmap-canvas > div', { timeout: 15000 });
  await A.type('#placeName', 'UI 테스트 장소');
  await A.type('#body', 'UI 테스트로 묻은 추억입니다');
  const fileInput = await A.$('input[type=file][multiple]');
  await fileInput.uploadFile(PHOTO);
  await A.waitForSelector('.media-tile img', { timeout: 10000 });
  check(true, '사진 첨부 미리보기');
  await clickText(A, 'button', '질문');
  await A.waitForFunction(() => document.querySelectorAll('select option').length > 1, { timeout: 8000 });
  const qVal = await A.evaluate(() => {
    const s = document.querySelector('select');
    const opt = [...s.options].find((o) => o.textContent.includes('처음 만난 날')) ?? s.options[1];
    return opt.value;
  });
  await A.select('select', qVal);
  await A.waitForSelector('.digit-native');
  await A.type('.digit-native', '010816');
  await shot(A, '04-bury-form');
  // 장소 검색 탭도 한번 확인
  await clickText(A, 'button', '장소 검색');
  await A.type('input[aria-label="장소 검색어"]', '카페');
  await A.keyboard.press('Enter');
  await A.waitForFunction(() => document.querySelectorAll('.place-row').length > 0 || document.body.textContent.includes('검색 결과가 없어요') || document.body.textContent.includes('실패'), { timeout: 10000 });
  const placeCount = await A.$$eval('.place-row', (r) => r.length);
  check(placeCount > 0, `카카오 장소 검색 결과 ${placeCount}건`);
  await shot(A, '05-place-search');
  await clickText(A, 'button', '현재 위치');
  await clickText(A, 'button', '여기에 묻기');
  await A.waitForFunction(() => document.body.textContent.includes('추억을 묻었어요') || document.querySelector('[role=alert]'), { timeout: 30000 });
  const alertTxt = await text(A, '[role=alert]');
  check(!alertTxt, '묻기 성공 (사진 R2 업로드 포함)', alertTxt ?? '');
  await A.waitForFunction(() => location.pathname === '/', { timeout: 5000 });
  await sleep(2000);
  check(!!(await A.$('.capsule-icon--mine')), '지도에 내 캡슐(MINE) 아이콘');
  await shot(A, '06-map-after-bury');

  // ---- B: 발견 (실제 위치 350m → 데모 모드로 다가가기) ----
  log('[B] 발견');
  const B = await newPage(north(450));
  // B는 시연 폰: ?demo=1로 열어 데모 기능을 켬 (주소창에서 파라미터는 바로 지워짐)
  await B.goto(`${APP}/login?demo=1`, { waitUntil: 'networkidle0' });
  check(await B.evaluate(() => !location.search.includes('demo')), '?demo=1은 주소창에서 지워짐');
  await B.type('#loginId', idB); await B.type('#password', PW);
  await clickText(B, 'button', '로그인');
  await B.waitForSelector('.kmap-canvas > div', { timeout: 15000 });
  await sleep(2500);
  const sheet450 = await text(B, '.nav-sheet');
  check(!(await B.$('.capsule-icon--fog')), '450m: 안개 없음', sheet450);
  log('    sheet@450:', sheet450);
  await B.setGeolocation(north(330));
  await B.waitForSelector('.stage-banner', { timeout: 15000 }).catch(() => null);
  const ban1 = await text(B, '.stage-banner');
  check(ban1?.includes('발견'), `330m: 배너 "${ban1}"`);
  check(!!(await B.$('.capsule-icon--fog')), '330m: 안개 "?" 아이콘');
  await shot(B, '07-fog');
  // 지도를 끌어 캡슐을 화면 밖으로 → 가장자리 화살표, 따라가기 멈춤
  for (let k = 0; k < 2; k++) {
    await B.mouse.move(195, 120); await B.mouse.down();
    for (let y = 120; y <= 640; y += 40) await B.mouse.move(195, y, { steps: 2 });
    await B.mouse.up();
  }
  await sleep(800);
  const arrow = await B.evaluate(() => {
    const a = document.querySelector('.edge-arrow'); if (!a) return null;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return a.contains(top) ? a.textContent : 'hidden:' + a.textContent;
  });
  check(!!arrow && !arrow.startsWith('hidden'), `화면 밖 캡슐 → 가장자리 화살표가 보임 "${arrow}"`);
  await shot(B, '07b-edge-arrow');
  await B.click('button[aria-label="내 위치로 이동"]');
  // [내 위치] → 따라가기 켜지고 지도가 내 위치로 돌아옴 (내 위치 점이 지도 가운데).
  // 화살표가 사라지는지는 보지 않음: 안개 원 중심이 일부러 어긋나 있어 캡슐이 하단 시트 밑이면 화살표가 남는 게 정상
  const recentered = await B.waitForFunction(() => {
    const c = document.querySelector('.kmap-canvas')?.getBoundingClientRect();
    const d = document.querySelector('.me-dot')?.getBoundingClientRect();
    if (!c || !d) return false;
    return Math.hypot(d.left + d.width / 2 - (c.left + c.width / 2), d.top + d.height / 2 - (c.top + c.height / 2)) < 30;
  }, { timeout: 5000 }).then(() => true, () => false);
  check(recentered && !!(await B.$('.home-locate--on')), '[내 위치] → 따라가기 켜짐, 지도가 내 위치로 돌아옴');
  // 홈 패널의 "지도에서 보기" → 패널이 내려가고 길 안내 카드(.nav-sheet)가 뜸
  await B.click('.home-nav-row');
  await B.waitForSelector('.nav-sheet', { timeout: 5000 }).catch(() => null);
  await sleep(600);
  // 길게 눌러 데모 모드 켜기 (화면 가운데 = 내 위치)
  await B.mouse.move(195, 422); await B.mouse.down(); await sleep(800); await B.mouse.up();
  await sleep(500);
  check(!!(await B.$('.demo-bar')), '길게 누르기 → 데모 모드');
  const banners = [ban1];
  for (let i = 0; i < 12; i++) {
    const s = await text(B, '.nav-sheet');
    if (s?.includes('열 수 있어요') && (await B.$('.capsule-icon--openable'))) break;
    const has = await B.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('50m 다가가기')));
    if (!has) { log('    no step button; sheet=', s); break; }
    await clickText(B, 'button', '50m 다가가기');
    await sleep(2200);
    const b = await text(B, '.stage-banner');
    if (b && b !== banners[banners.length - 1]) banners.push(b);
    if (await B.$('.capsule-icon--locked')) await shot(B, '08-revealed');
  }
  log('    banners:', banners);
  check(banners.some((b) => b?.includes('정확한 위치')), 'REVEALED 배너');
  check(banners.some((b) => b?.includes('열 수 있어요')), 'OPENABLE 배너');
  check(!!(await B.$('.capsule-icon--openable')), '열 수 있음 아이콘');
  await shot(B, '09-openable');

  // ---- B: 열기 (틀린 답 → 맞는 답) ----
  log('[B] 열기');
  await clickText(B, '.nav-sheet button', '열기');
  await B.waitForFunction(() => location.pathname.startsWith('/capsules/'), { timeout: 5000 });
  await B.waitForSelector('.digit-native', { timeout: 15000 });
  await shot(B, '10-lock');
  await B.type('.digit-native', '991231');
  await clickText(B, 'button', '열기');
  await B.waitForFunction(() => document.body.textContent.includes('남은 기회'), { timeout: 8000 });
  check((await B.evaluate(() => document.body.textContent)).includes('남은 기회 4번'), '틀린 답 → 남은 기회 4번');
  await B.type('.digit-native', '010816');
  await clickText(B, 'button', '열기');
  await B.waitForSelector('.memory-card', { timeout: 10000 });
  await B.waitForFunction(() => { const i = document.querySelector('.photo-track img'); return i && i.complete && i.naturalWidth > 0; }, { timeout: 15000 });
  check(true, '추억 카드 + 사진 표시');
  check((await text(B, '.memory-card'))?.includes('UI 테스트로 묻은 추억'), '글 표시');
  await shot(B, '11-memory');

  // ---- B: 지도로 돌아가면 OPENED, 내 정보 목록 ----
  await B.goto(`${APP}/`, { waitUntil: 'networkidle0' });
  await sleep(2500);
  check(!!(await B.$('.capsule-icon--opened')), '지도: 열린 캡슐 아이콘 (known+nearby 합침)');
  await B.goto(`${APP}/me`, { waitUntil: 'networkidle0' });
  await clickText(B, 'button', '내가 연 추억');
  await sleep(1000);
  check((await B.evaluate(() => document.body.textContent)).includes('UI 테스트 장소'), '내 정보: 내가 연 추억 목록');
  await shot(B, '12-profile');
  // 새로고침해도 로그인 유지 + SPA 경로
  await B.reload({ waitUntil: 'networkidle0' });
  check(B.url().endsWith('/me') && (await B.evaluate(() => document.body.textContent)).includes('유아이B'), '새로고침해도 로그인 유지');
} catch (e) {
  fails++;
  log('ERROR', e.message);
  for (const p of (await Promise.all(browser.browserContexts().map((c) => c.pages()))).flat()) {
    await p.screenshot({ path: `${OUT}/zz-error-${Math.random().toString(36).slice(2,6)}.png`, fullPage: true }).catch(() => {});
  }
} finally {
  log(`\n실패 ${fails}개. 계정: ${idA}, ${idB}`);
  await browser.close();
  process.exit(fails ? 1 : 0);
}
