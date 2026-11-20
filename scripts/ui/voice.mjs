/**
 * 브라우저 E2E: 음성 녹음(실제 마이크) → R2 업로드 → 묻기 → 재생.
 * headless는 이 Mac에서 getUserMedia가 멈춰서 **창을 띄워** 실행한다. 처음엔 macOS가 Chrome 마이크 권한을 물어볼 수 있음.
 * `npm run dev` 켠 상태에서 실행. VOICE_FAKE=1이면 실제 마이크 대신 Chrome 가짜 장치 사용.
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (c, l, x = '') => { console.log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const id = `test_voice_${Date.now().toString(36).slice(-5)}`;
const s = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: id, password: 'test-password-123', nickname: '음성' }) })).json();

const args = ['--no-first-run', '--use-fake-ui-for-media-stream', '--window-size=420,900'];
if (process.env.VOICE_FAKE) args.push('--use-fake-device-for-media-stream');
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args });
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions(APP, ['geolocation', 'microphone']);
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
await page.setGeolocation({ latitude: 37.5796, longitude: 126.977, accuracy: 10 });
page.on('pageerror', (e) => console.log('    [pageerror]', e.message));
await page.goto(APP + '/login');
await page.evaluate((sess) => localStorage.setItem('moit.session', JSON.stringify(sess)), { token: s.accessToken, user: s.user });
const clickText = (t) => page.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.includes(t) && !e.disabled); b?.click(); return !!b; }, t);

try {
  await page.goto(APP + '/capsules/new', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.bury-map .kmap-canvas > div', { timeout: 15000 });
  check(await clickText('음성'), '음성 버튼 → 녹음 시트');
  await page.waitForSelector('[role=dialog][aria-label="음성 녹음"]');
  await clickText('녹음 시작');
  console.log('    (마이크 권한 창이 뜨면 허용해 주세요. 최대 60초 기다림)');
  await page.waitForFunction(() => document.body.textContent.includes('정지') || document.querySelector('.sheet .error-text'), { timeout: 60000 });
  const recErr = await page.$eval('.sheet .error-text', (e) => e.textContent).catch(() => null);
  check(!recErr, '녹음 시작 (getUserMedia + MediaRecorder)', recErr ?? '');
  if (recErr) throw new Error('녹음 시작 실패');
  await sleep(3500);
  await page.screenshot({ path: `${OUT}/30-voice-recording.png` });
  await clickText('정지');
  await page.waitForSelector('.sheet audio', { timeout: 10000 });
  const local = await page.$eval('.sheet audio', (a) => new Promise((r) => { const done = () => r({ dur: a.duration, err: a.error?.code ?? null }); if (a.readyState >= 1) done(); else { a.onloadedmetadata = done; a.onerror = done; setTimeout(done, 5000); } }));
  console.log('    녹음 결과 미리듣기:', JSON.stringify(local));
  check(!local.err, '녹음 파일 미리듣기 로드');
  await page.screenshot({ path: `${OUT}/31-voice-recorded.png` });
  await clickText('담기');
  await page.waitForSelector('.media-audio', { timeout: 5000 });
  const tile = await page.$eval('.media-tile', (e) => e.textContent);
  check(/0:0[3-4]/.test(tile), `첨부 타일에 길이 표시 (${tile.trim()})`);

  await page.type('#body', '음성 테스트');
  await clickText('나만');
  await clickText('여기에 묻기');
  await page.waitForFunction(() => document.body.textContent.includes('추억을 묻었어요') || document.querySelector('[role=alert]'), { timeout: 60000 });
  const alertTxt = await page.$eval('[role=alert]', (e) => e.textContent).catch(() => null);
  check(!alertTxt, '음성 업로드 + 묻기', alertTxt ?? '');
  await page.waitForFunction(() => location.pathname === '/', { timeout: 8000 });
  const mine = await (await fetch(`${API}/me/capsules`, { headers: { Authorization: `Bearer ${s.accessToken}` } })).json();
  check(mine.capsules[0].audioCount === 1, `서버 기록: 음성 ${mine.capsules[0].audioCount}개`);
  await page.goto(`${APP}/capsules/${mine.capsules[0].id}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.memory-card audio', { timeout: 10000 });
  const play = await page.$eval('.memory-card audio', (a) => new Promise((r) => { const done = () => r({ readyState: a.readyState, dur: a.duration, err: a.error?.code ?? null }); if (a.readyState >= 1) done(); else { a.onloadedmetadata = done; a.onerror = done; setTimeout(done, 8000); } }));
  console.log('    서버에서 받은 음성:', JSON.stringify(play));
  check(play.readyState >= 1 && !play.err, '추억 카드에서 음성 재생 메타데이터 로드');
  await page.screenshot({ path: `${OUT}/32-voice-card.png` });
} catch (e) { fails++; console.log('ERROR', e.message); await page.screenshot({ path: `${OUT}/zz-voice-error.png`, fullPage: true }).catch(() => {}); }
await browser.close();
console.log(fails ? `\n실패 ${fails}개` : '\n실패 0개');
process.exit(fails ? 1 : 0);
