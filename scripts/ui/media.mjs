/** 브라우저 E2E: 동영상 선택(길이 읽기) → R2 업로드 → 묻기 → 재생. `npm run dev` 켠 상태에서 실행. */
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
const id = `test_media_${Date.now().toString(36).slice(-5)}`;
const s = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: id, password: 'test-password-123', nickname: '미디어' }) })).json();

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.createBrowserContext();
await ctx.overridePermissions(APP, ['geolocation']);
const page = await ctx.newPage();
await page.setViewport({ width: 390, height: 844 });
await page.setGeolocation({ latitude: 37.5796, longitude: 126.977, accuracy: 10 });
page.on('pageerror', (e) => console.log('    [pageerror]', e.message));
await page.goto(APP + '/login');
await page.evaluate((sess) => localStorage.setItem('moit.session', JSON.stringify(sess)), { token: s.accessToken, user: s.user });
const clickText = (t) => page.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.includes(t) && !e.disabled); b?.click(); return !!b; }, t);

try {
  await page.goto(APP + '/capsules/new', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.bury-map .kmap-canvas > div', { timeout: 15000 });
  // 음성 녹음은 headless Chrome의 getUserMedia가 이 기기에서 멈춰 생략 (API 스모크에서 음성 업로드 확인)
  // 동영상: 캔버스를 3초 녹화해 mp4 파일로 만든 뒤 파일 입력에 넣는다
  const made = await page.evaluate(async () => {
    const type = ['video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return 'no-mp4';
    const c = document.createElement('canvas'); c.width = 320; c.height = 240;
    const g = c.getContext('2d'); let f = 0;
    const iv = setInterval(() => { g.fillStyle = `hsl(${f++ * 7},70%,50%)`; g.fillRect(0, 0, 320, 240); }, 33);
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: type });
    const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start(); await new Promise((r) => setTimeout(r, 3000)); rec.stop(); await done; clearInterval(iv);
    const file = new File(chunks, 'clip.mp4', { type: 'video/mp4' });
    const dt = new DataTransfer(); dt.items.add(file);
    const input = document.querySelector('input[type=file][accept^="video"]');
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  });
  console.log('    video source:', made);
  await sleep(2500);
  const vidErr = await page.$$eval('.error-text', (e) => e.map((x) => x.textContent).join(' | '));
  const hasVideo = !!(await page.$('.media-tile video'));
  check(hasVideo, '동영상 첨부 (길이 읽기)', vidErr);

  await page.type('#body', '미디어 테스트');
  await clickText('나만');
  await clickText('여기에 묻기');
  await page.waitForFunction(() => document.body.textContent.includes('추억을 묻었어요') || document.querySelector('[role=alert]'), { timeout: 60000 });
  const alertTxt = await page.$eval('[role=alert]', (e) => e.textContent).catch(() => null);
  check(!alertTxt, '음성·동영상 업로드 + 묻기', alertTxt ?? '');
  await page.waitForFunction(() => location.pathname === '/', { timeout: 5000 });
  const mine = await (await fetch(`${API}/me/capsules`, { headers: { Authorization: `Bearer ${s.accessToken}` } })).json();
  const cid = mine.capsules[0].id;
  check(mine.capsules[0].videoCount === (hasVideo ? 1 : 0), `서버 기록: 음성 ${mine.capsules[0].audioCount}, 동영상 ${mine.capsules[0].videoCount}`);
  await page.goto(`${APP}/capsules/${cid}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.memory-card');
  const media = await page.evaluate(async () => {
    const out = {};
    for (const el of document.querySelectorAll('.memory-card audio, .memory-card video')) {
      await new Promise((r) => { if (el.readyState >= 1) r(); else { el.onloadedmetadata = r; el.onerror = r; setTimeout(r, 8000); } });
      out[el.tagName] = { readyState: el.readyState, duration: el.duration, error: el.error?.code ?? null };
    }
    return out;
  });
  console.log('    playback:', JSON.stringify(media));
  if (hasVideo) check(media.VIDEO?.readyState >= 1 && !media.VIDEO.error, '동영상 재생 메타데이터 로드');
  await page.screenshot({ path: `${OUT}/20-media-card.png` });
} catch (e) { fails++; console.log('ERROR', e.message); await page.screenshot({ path: `${OUT}/zz-media-error.png`, fullPage: true }); }
console.log(`실패 ${fails}개. 계정: ${id}`);
await browser.close();
process.exit(fails ? 1 : 0);
