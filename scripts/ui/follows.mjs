/**
 * 브라우저 E2E: 팔로워·팔로잉 목록, 맞팔로우·취소, 새 팔로워 배지, 알림 설정, 게시물 시간(시·분).
 *   B·C가 A를 팔로우 → A 지도 프로필 버튼에 배지 2 → 내 프로필 팔로워 숫자 → 팔로워 목록, "새 팔로워" 강조 →
 *   봤음 처리(newFollowerCount 0) → B 맞팔로우(친구) → D 검색·팔로우 → 팔로잉 목록 "대기 중" → 취소 → 다시 팔로우 →
 *   /settings 알림 설정(팔로우·내 추억을 엶 두 가지) 끄기·켜기.
 * `npm run dev` 켠 상태에서 실행. 계정은 모두 test_로 시작한다.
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
const ids = { a: `test_fw_a_${sfx}`, b: `test_fw_b_${sfx}`, c: `test_fw_c_${sfx}`, d: `test_fw_d_${sfx}` };

const call = async (path, token, opts = {}) => {
  const r = await fetch(API + path, { method: opts.method ?? 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const signup = (loginId, nickname) => call('/auth/signup', null, { method: 'POST', body: { loginId, password: PW, nickname } });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
const ctx = await browser.createBrowserContext();
await ctx.overridePermissions(APP, ['geolocation']);
const A = await ctx.newPage();
await A.emulateTimezone('Asia/Seoul');
await A.setViewport({ width: 360, height: 780 }); // 작은 안드로이드 폭
await A.setGeolocation({ latitude: P.lat, longitude: P.lng, accuracy: 8 });
A.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 300)));

const clickIn = async (sel, t) => {
  const ok = await A.evaluate((sel, t) => {
    const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(t) && !e.disabled);
    if (el) { el.click(); return true; } return false;
  }, sel, t);
  if (!ok) throw new Error(`no ${sel} with text ${t}`);
};
/** 닉네임이 name인 목록 줄의 정보 */
const row = (name) => A.evaluate((name) => {
  const li = [...document.querySelectorAll('li.follow-row')].find((e) => e.querySelector('strong')?.textContent.includes(name));
  if (!li) return null;
  return { text: li.innerText, isNew: li.classList.contains('follow-row--new'), buttons: [...li.querySelectorAll('button')].map((b) => b.textContent.trim()) };
}, name);
const clickRow = (name, label) => A.evaluate((name, label) => {
  const li = [...document.querySelectorAll('li.follow-row')].find((e) => e.querySelector('strong')?.textContent.includes(name));
  const b = li && [...li.querySelectorAll('button')].find((x) => x.textContent.trim() === label && !x.disabled);
  if (b) b.click();
  return !!b;
}, name, label);
const waitRow = (name, fn, timeout = 8000) => A.waitForFunction((name, fn) => {
  const li = [...document.querySelectorAll('li.follow-row')].find((e) => e.querySelector('strong')?.textContent.includes(name));
  return li && new Function('li', `return (${fn})(li)`)(li);
}, { timeout }, name, fn.toString());
const shot = (name) => A.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
const kst = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)).replace(/-/g, '.');

try {
  const a = await signup(ids.a, '팔로우A'), b = await signup(ids.b, '팔로우B'), c = await signup(ids.c, '팔로우C'), d = await signup(ids.d, '팔로우D');
  await call(`/follows/${a.user.id}`, b.accessToken, { method: 'POST' });
  await sleep(1100); // 최근 순 확인용으로 시각을 벌린다
  await call(`/follows/${a.user.id}`, c.accessToken, { method: 'POST' });

  log('[1] 지도: 프로필 버튼 새 팔로워 배지');
  await A.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await A.waitForSelector('#loginId');
  await A.type('#loginId', ids.a); await A.type('#password', PW);
  await clickIn('button', '로그인');
  await A.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  const badge = await A.waitForFunction(() => document.querySelector('a.tab-bar-item[href="/me"] .count-badge')?.textContent, { timeout: 10000 }).then((h) => h.jsonValue(), () => null);
  check(badge === '2', '프로필 버튼 배지 2', `got ${badge}`);
  await shot('fw-01-map-badge');

  log('[2] 내 프로필 → 팔로워 숫자 → 팔로워 목록: 새 팔로워 강조, 맞팔로우 버튼');
  await A.waitForFunction(() => !document.querySelector('.capsule-intro'), { timeout: 10000 }); // 로그인 연출이 끝난 뒤
  await A.click('a.tab-bar-item[href="/me"]');
  await A.waitForFunction(() => location.pathname === '/me');
  const statBadge = await A.waitForFunction(() => document.querySelector('a.profile-stat[href="/friends?tab=followers"] .count-badge')?.textContent, { timeout: 10000 }).then((h) => h.jsonValue(), () => null);
  check(statBadge === '2', '내 프로필: 팔로워 숫자 옆 배지 2', `got ${statBadge}`);
  await A.click('a.profile-stat[href="/friends?tab=followers"]');
  await A.waitForSelector('li.follow-row', { timeout: 10000 });
  const tab = await A.evaluate(() => document.querySelector('[role=tab][aria-pressed=true]')?.textContent);
  check(tab?.startsWith('팔로워'), '팔로워 목록이 열림', tab);
  const names = await A.$$eval('li.follow-row strong', (els) => els.map((e) => e.textContent));
  check(names[0]?.includes('팔로우C') && names[1]?.includes('팔로우B'), '최근 순 (C, B)', JSON.stringify(names));
  const rb = await row('팔로우B');
  check(rb?.isNew && rb.text.includes('새 팔로워'), 'B "새 팔로워" 강조', JSON.stringify(rb));
  check(rb?.buttons.includes('맞팔로우'), 'B 옆에 맞팔로우 버튼', JSON.stringify(rb));
  const fl = (await call('/follows/followers', a.accessToken)).followers.find((u) => u.id === b.user.id);
  check(rb?.text.includes(kst(fl.followedAt)), `팔로우한 시각을 한국 시간 시·분으로 (${kst(fl.followedAt)})`, rb?.text);
  await shot('fw-02-followers');
  await sleep(800);
  const me = await call('/me', a.accessToken);
  check(me.stats.newFollowerCount === 0, '목록을 보여 준 뒤 봤음 처리 (newFollowerCount 0)', JSON.stringify(me.stats));

  log('[3] 맞팔로우 → 바로 친구로');
  check(await clickRow('팔로우B', '맞팔로우'), '맞팔로우 누름');
  await waitRow('팔로우B', (li) => li.innerText.includes('친구') && !li.querySelector('button'));
  check(true, 'B 줄이 "친구"로 바뀜');
  check((await row('팔로우B')).isNew, '이번 화면에선 강조 유지');
  check((await call(`/users/search?loginId=${ids.b}`, a.accessToken)).friend, '서버도 A·B 친구');
  await clickIn('[role=tab]', '친구');
  await A.waitForFunction(() => document.body.innerText.includes('팔로우B'), { timeout: 8000 });
  check(true, '친구 목록에 B');

  log('[4] 친구 추가에서 D 검색·팔로우 → 팔로잉 목록 "대기 중" → 취소 → 다시 팔로우');
  await A.goto(`${APP}/friends/add`, { waitUntil: 'networkidle0' });
  await A.type('input[aria-label="친구 아이디"]', ids.d);
  await clickIn('button', '찾기');
  await A.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '팔로우'), { timeout: 8000 });
  await clickIn('button', '팔로우');
  await A.waitForFunction(() => document.body.innerText.includes('팔로우 중 · 취소'), { timeout: 8000 });
  await A.goto(`${APP}/friends?tab=following`, { waitUntil: 'networkidle0' });
  await A.waitForSelector('li.follow-row');
  const followingNames = await A.$$eval('li.follow-row strong', (els) => els.map((e) => e.textContent));
  check(followingNames[0]?.includes('팔로우D'), '방금 팔로우한 D가 맨 위', JSON.stringify(followingNames));
  const rd = await row('팔로우D');
  check(rd?.text.includes('대기 중') && rd.buttons.includes('취소'), 'D "대기 중" + 취소', JSON.stringify(rd));
  const rb2 = await row('팔로우B');
  check(rb2?.text.includes('친구') && !rb2.buttons.length, 'B는 친구 (버튼 없음)', JSON.stringify(rb2));
  await shot('fw-03-following');
  check(await clickRow('팔로우D', '취소'), '취소 누름');
  await waitRow('팔로우D', (li) => li.innerText.includes('취소됨'));
  check(!(await call(`/users/search?loginId=${ids.d}`, a.accessToken)).iFollow, '서버: 팔로우 취소됨');
  await shot('fw-04-cancelled');
  check(await clickRow('팔로우D', '다시 팔로우'), '다시 팔로우 누름');
  await waitRow('팔로우D', (li) => li.innerText.includes('대기 중'));
  check((await call(`/users/search?loginId=${ids.d}`, a.accessToken)).iFollow, '서버: 다시 팔로우');

  log('[5] D가 맞팔 → A 팔로잉 목록에서 친구');
  await call(`/follows/${a.user.id}`, d.accessToken, { method: 'POST' });
  await A.goto(`${APP}/friends`, { waitUntil: 'networkidle0' });
  const tab2 = await A.evaluate(() => document.querySelector('[role=tab][aria-pressed=true]')?.textContent);
  check(tab2?.startsWith('팔로워'), 'D가 새 팔로워 → 다시 팔로워 목록부터', tab2);
  const rdNew = await row('팔로우D'), rbOld = await row('팔로우B');
  check(rdNew?.isNew && !rbOld?.isNew, '새로 온 D만 강조 (본 B는 아님)', JSON.stringify([rdNew, rbOld]));
  check(rdNew?.text.includes('친구'), 'D는 이미 내가 팔로우 중 → 친구', rdNew?.text);

  log('[6] 다시 들어오면 강조 없음, 지도 배지 없음');
  await sleep(800);
  await A.goto(`${APP}/friends`, { waitUntil: 'networkidle0' });
  await A.waitForSelector('[role=tab]');
  const tab3 = await A.evaluate(() => document.querySelector('[role=tab][aria-pressed=true]')?.textContent);
  check(tab3?.startsWith('친구'), '새 팔로워 없으면 친구 목록부터', tab3);
  await A.goto(`${APP}/`, { waitUntil: 'networkidle0' });
  await sleep(1000);
  check(!(await A.$('a.tab-bar-item[href="/me"] .count-badge')), '탭 바 배지 사라짐');

  log('[7] 알림 설정 (두 가지: 팔로우, 친구가 내 추억을 엶)');
  await A.goto(`${APP}/settings`, { waitUntil: 'networkidle0' });
  await A.waitForSelector('button[role=switch]:not([disabled])');
  const sw = () => A.$$eval('button[role=switch]', (els) => els.map((e) => e.getAttribute('aria-checked')));
  check(JSON.stringify(await sw()) === '["true","true"]', '두 가지, 기본 모두 켜짐', JSON.stringify(await sw()));
  check(!(await A.evaluate(() => document.body.innerText.includes('새 추억을 묻었을 때'))), '"친구가 새 추억을 묻었을 때" 항목 없음');
  await A.click('button[role=switch][aria-labelledby="noti-opened"]');
  await A.waitForFunction(() => document.querySelector('[aria-labelledby="noti-opened"]').getAttribute('aria-checked') === 'false' && !document.querySelector('[aria-labelledby="noti-opened"]').disabled);
  const s1 = await call('/me/notification-settings', a.accessToken);
  check(s1.opened === false && s1.follow, '"내 추억을 엶" 끄기 → 서버 반영 (팔로우는 그대로)', JSON.stringify(s1));
  await A.reload({ waitUntil: 'networkidle0' });
  await A.waitForSelector('button[role=switch]:not([disabled])');
  check(JSON.stringify(await sw()) === '["true","false"]', '새로고침해도 유지', JSON.stringify(await sw()));
  await A.click('button[role=switch][aria-labelledby="noti-opened"]');
  await A.waitForFunction(() => document.querySelector('[aria-labelledby="noti-opened"]').getAttribute('aria-checked') === 'true' && !document.querySelector('[aria-labelledby="noti-opened"]').disabled);
  check((await call('/me/notification-settings', a.accessToken)).opened === true, '다시 켜기');
} catch (e) {
  fails++;
  log('  ✗ 예외', e.message);
  await shot('fw-error').catch(() => {});
} finally {
  await browser.close();
}
log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
