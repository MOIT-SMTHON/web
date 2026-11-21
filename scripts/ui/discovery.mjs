/**
 * 브라우저 E2E: 실시간 발견 목록 + 추억 기준 원.
 * 친구 A가 추억 1개 / 3개 / 10개를 묻어 둔 상황에서 B 화면을 확인한다. `npm run dev` 켠 상태에서 실행.
 *  - 지도에는 목표 1개의 원만 (200m 단계: 200m + 100m 원, 아이콘 없음)
 *  - 열 수 있는 추억은 아이콘으로 항상 보임
 *  - 길 안내 카드의 "근처 추억 N개" 목록: 단계 순 → 거리 순, 누르면 목표가 바뀜
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = process.env.SHOTS_DIR ?? `${HERE}../../.scratch/shots`;
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(`${HERE}../../.env`, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = env.VITE_API_BASE_URL.replace(/\/+$/, '');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const PW = 'test-password-123';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (c, l, x = '') => { console.log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const signup = async (id, nick) => (await call('POST', '/auth/signup', null, { loginId: id, password: PW, nickname: nick })).json;
// 기준점에서 (동쪽 m, 북쪽 m)
const at = (o, east, north) => ({ lat: o.lat + north / 111320, lng: o.lng + east / (111320 * Math.cos((o.lat * Math.PI) / 180)) });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });

async function scenario(name, origin, spots) {
  console.log(`\n== ${name} (추억 ${spots.length}개)`);
  const tag = Date.now().toString(36).slice(-5);
  const a = await signup(`test_disc_a_${tag}`, '민지');
  const b = await signup(`test_disc_b_${tag}`, '유저B');
  await call('POST', `/follows/${b.user.id}`, a.accessToken);
  await call('POST', `/follows/${a.user.id}`, b.accessToken);
  for (const [i, [e, n]] of spots.entries()) {
    const p = at(origin, e, n);
    const r = await call('POST', '/capsules', a.accessToken, { lat: p.lat, lng: p.lng, accuracy: 5, location: { source: 'CURRENT' }, body: `${name} 추억 ${i + 1}`, media: [], visibility: 'FRIENDS', lock: { type: 'NONE' } });
    if (r.status !== 201) console.log('    묻기 실패', r.status, JSON.stringify(r.json));
  }
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.setGeolocation({ latitude: origin.lat, longitude: origin.lng, accuracy: 8 });
  page.on('pageerror', (e) => console.log('    [pageerror]', e.message));
  await page.goto(APP + '/login');
  await page.evaluate((sess) => localStorage.setItem('moit.session', JSON.stringify(sess)), { token: b.accessToken, user: b.user });
  await page.goto(APP + '/', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.kmap-canvas > div', { timeout: 15000 });
  await page.waitForSelector('.kmap-canvas .me-dot', { timeout: 15000 });
  // 홈 패널의 "지도에서 보기"를 누르면 패널이 내려가고 길 안내 카드가 뜬다
  await page.waitForSelector('.home-nav-row', { timeout: 20000 }).catch(() => null);
  await page.click('.home-nav-row').catch(() => null);
  await page.waitForFunction(() => document.querySelector('.nav-list-btn'), { timeout: 20000 }).catch(() => null);
  await sleep(2500);
  return page;
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent).catch(() => null);
const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });
const expand = (page) => page.click('.nav-list-btn');
const listItems = (page) => page.$$eval('.discovery-item', (els) => els.map((e) => ({ text: e.textContent, on: e.classList.contains('discovery-item--on') })));

try {
  // 1개: 150m → 200m 단계 (원 2개, 아이콘 없음)
  {
    const o = { lat: 37.5796, lng: 126.977 };
    const page = await scenario('1개', o, [[150, 0]]);
    const toggle = await text(page, '.nav-list-btn');
    check(toggle?.includes('근처 추억 1개'), `목록 버튼 "${toggle}"`);
    check(!(await page.$('.kmap-canvas .capsule-icon--locked')), '200m 단계: 지도에 추억 아이콘 없음 (원만)');
    check((await text(page, '.nav-sheet'))?.includes('정확한 위치가 드러났어요'), '시트: 정확한 위치가 드러났어요');
    const centered = await page.evaluate(() => {
      const c = document.querySelector('.kmap-canvas').getBoundingClientRect();
      const d = document.querySelector('.kmap-canvas .me-dot').getBoundingClientRect();
      return Math.hypot(d.left + d.width / 2 - (c.left + c.width / 2), d.top + d.height / 2 - (c.top + c.height / 2)) < 30;
    });
    check(centered, '지도가 내 위치를 가운데로 (위치가 지도보다 먼저 와도)');
    await shot(page, '40-one');
  }
  // 3개: 비슷한 곳에 모여 있음 (200m 단계 2개 + 400m 단계 1개)
  {
    const o = { lat: 37.5512, lng: 126.9882 };
    const page = await scenario('3개', o, [[140, 30], [170, 80], [300, 60]]);
    await shot(page, '41-three');
    await expand(page);
    await sleep(400);
    const items = await listItems(page);
    console.log('    목록:', items.map((i) => i.text).join(' | '));
    check(items.length === 3, '목록 3개');
    check(items[0].on, '맨 위(가장 가까운 200m 단계)가 기본 목표');
    await shot(page, '42-three-list');
    // 두 번째 추억으로 목표 바꾸기
    const btns = await page.$$('.discovery-item');
    await btns[1].click();
    await sleep(1200);
    await expand(page);
    await sleep(300);
    const after = await listItems(page);
    check(after[1].on && !after[0].on, '목록에서 고르면 목표가 바뀜 (따라가는 중 표시)');
    await shot(page, '43-three-picked');
  }
  // 10개: 열 수 있음 2 + 200m 4 + 400m 4
  {
    const o = { lat: 37.5704, lng: 126.9921 };
    const spots = [[60, 10], [-40, 70], [120, 40], [-150, 20], [90, -140], [10, 180], [250, 60], [-280, -90], [160, 300], [-60, -350]];
    const page = await scenario('10개', o, spots);
    const openIcons = (await page.$$('.kmap-canvas .capsule-icon--openable')).length;
    check(openIcons === 2, `열 수 있는 추억 아이콘 ${openIcons}개 (2개 기대)`);
    check(!(await page.$('.kmap-canvas .capsule-icon--locked')), '200m 단계 추억은 지도에 아이콘 없음');
    await shot(page, '44-ten');
    await expand(page);
    await sleep(400);
    const items = await listItems(page);
    console.log('    목록:', items.map((i) => i.text).join(' | '));
    check(items.length === 10, `목록 10개 (${items.length})`);
    const order = items.map((i) => (i.text.includes('열 수 있음') ? 0 : i.text.includes('200m 안') ? 1 : 2));
    check(order.every((v, i) => i === 0 || order[i - 1] <= v), '정렬: 열 수 있음 → 200m 안 → 400m 안');
    check(items.slice(0, 1).every((i) => !i.text.includes('누군가')) && items.some((i) => i.text.includes('누군가의 추억')), '400m 단계는 "누군가의 추억"으로 표시');
    await shot(page, '45-ten-list');
    // 400m 단계 추억을 골라 보기
    const btns = await page.$$('.discovery-item');
    await btns[items.length - 1].click();
    await sleep(1500);
    await shot(page, '46-ten-fog-picked');
    check(!!(await page.$('.kmap-canvas .capsule-icon--fog')), '400m 단계 추억을 고르면 안개 원 + "?"');
  }
} catch (e) { fails++; console.log('ERROR', e.message); }
await browser.close();
console.log(fails ? `\n실패 ${fails}개` : '\n실패 0개');
process.exit(fails ? 1 : 0);
