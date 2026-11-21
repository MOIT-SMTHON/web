/** 브라우저 E2E: 안드로이드 웹뷰 메시지 규약(ready/auth/location/openCapsule/refreshGeofences) 흉내. `npm run dev` 켠 상태에서 실행. */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WEBDIR = `${HERE}../..`;
const OUT = process.env.SHOTS_DIR ?? `${HERE}../../.scratch/shots`;
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(`${WEBDIR}/.env`, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = env.VITE_API_BASE_URL.replace(/\/+$/, '');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (c, l, x = '') => { console.log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const id = `test_app_${Date.now().toString(36).slice(-5)}`;
const s = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: id, password: 'test-password-123', nickname: '앱' }) })).json();
const P = { lat: 37.5704, lng: 126.9921 };
// 내 캡슐 하나 (멀리서 알림 눌러 들어오는 상황 흉내)
const cap = await (await fetch(`${API}/capsules`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.accessToken}` }, body: JSON.stringify({ lat: P.lat, lng: P.lng, accuracy: 5, location: { source: 'CURRENT' }, body: '앱 테스트', visibility: 'PRIVATE', lock: { type: 'NONE' } }) })).json();

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await (await browser.createBrowserContext()).newPage();
await page.setViewport({ width: 390, height: 844 });
// 웹뷰 흉내: ReactNativeWebView.postMessage 기록. 브라우저 geolocation은 쓰지 않아야 함
await page.evaluateOnNewDocument(() => {
  window.__sent = [];
  window.ReactNativeWebView = { postMessage: (d) => window.__sent.push(JSON.parse(d)) };
  navigator.geolocation.watchPosition = () => { window.__geoUsed = true; return 0; };
});
page.on('pageerror', (e) => console.log('    [pageerror]', e.message));
try {
  await page.goto(APP + '/login', { waitUntil: 'networkidle0' });
  let sent = await page.evaluate(() => window.__sent);
  check(sent.some((m) => m.type === 'ready'), '웹 → 앱 ready');
  await page.type('#loginId', id); await page.type('#password', 'test-password-123');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('로그인')).click());
  await page.waitForSelector('.kmap-canvas > div', { timeout: 15000 });
  sent = await page.evaluate(() => window.__sent);
  check(sent.some((m) => m.type === 'auth' && typeof m.accessToken === 'string' && m.accessToken.length > 20), '로그인 → 앱에 auth(accessToken)');
  // 앱 → 웹 location (안드로이드는 document로 옴)
  const far = { latitude: P.lat + 0.02, longitude: P.lng, accuracy: 12 };
  await page.evaluate((c) => document.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'location', coords: c }) })), far);
  await sleep(1500);
  check(!!(await page.$('.me-dot')) && !(await page.evaluate(() => window.__geoUsed)), '앱 location 메시지로 내 위치 표시 (브라우저 geolocation 안 씀)');
  // iOS 방식 (window)도 받는지
  await page.evaluate((c) => window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'location', coords: c }) })), { ...far, latitude: far.latitude + 0.0001 });
  await sleep(500);
  // 잘못된 메시지는 무시
  await page.evaluate(() => { document.dispatchEvent(new MessageEvent('message', { data: 'not json' })); document.dispatchEvent(new MessageEvent('message', { data: '{"type":"location"}' })); });
  // openCapsule → 지도에서 그 캡슐로 이동 + 선택
  await page.evaluate((id) => document.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'openCapsule', capsuleId: id }) })), cap.id);
  await sleep(1500);
  const sheet = await page.$eval('.nav-sheet', (e) => e.textContent);
  check(sheet.includes('내가 묻은 추억') && sheet.includes('다시 보기'), 'openCapsule → 그 캡슐 선택 (하단 시트)', sheet);
  check(!!(await page.$('.capsule-icon--mine')), '지도가 그 캡슐로 이동 (아이콘 보임)');
  await page.screenshot({ path: `${OUT}/30-app-open-capsule.png` });
  // 다른 화면에 있을 때 openCapsule → 지도로 와서 선택
  await page.goto(APP + '/me', { waitUntil: 'networkidle0' });
  await page.evaluate((c) => document.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'location', coords: c }) })), far);
  await page.evaluate((id) => document.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'openCapsule', capsuleId: id }) })), cap.id);
  await sleep(2500);
  check(new URL(page.url()).pathname === '/' && (await page.$eval('.nav-sheet', (e) => e.textContent)).includes('내가 묻은 추억'), '다른 화면에서도 openCapsule → 지도로 이동해 선택');
  const iconInView = await page.evaluate(() => { const r = document.querySelector('.capsule-icon--mine')?.getBoundingClientRect(); return !!r && r.top > 0 && r.top < innerHeight && r.left > 0 && r.left < innerWidth; });
  check(iconInView, '…그리고 지도가 그 캡슐 위치로 이동');
  // 지도를 끌면 화면 밖 → 가장자리 화살표? (발견 중인 캡슐만 대상이라 여기선 확인 생략)
  // 로그아웃 → auth null
  await page.goto(APP + '/settings', { waitUntil: 'networkidle0' });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('로그아웃')).click());
  await sleep(500);
  sent = await page.evaluate(() => window.__sent);
  check(sent.some((m) => m.type === 'auth' && m.accessToken === null), '로그아웃 → 앱에 auth(null)');
} catch (e) { fails++; console.log('ERROR', e.message); await page.screenshot({ path: `${OUT}/zz-bridge.png` }); }
console.log(`실패 ${fails}개. 계정: ${id}`);
await browser.close();
process.exit(fails ? 1 : 0);
