/**
 * 브라우저 E2E: 묻기 화면의 사진·동영상 "촬영하기 / 앨범에서 고르기".
 * 실제 카메라는 못 여니 촬영 입력(capture)에 파일을 넣어 같은 흐름을 탄다.
 *   휴대폰(터치): 사진 → 시트 → 사진 찍기(capture 입력) → 담김 / 촬영 취소 → 아무 일 없음 /
 *   형식이 빈 사진(확장자로 판단) / 3GP 거부 / 200MB 초과 / 2분 초과 / 정상 동영상 /
 *   PC: 시트 없이 바로 파일 선택. 버튼 문구 "🎙 음성 녹음".
 * `npm run dev` 켠 상태에서 실행. 계정은 test_로 시작한다.
 */
import puppeteer, { KnownDevices } from 'puppeteer-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = process.env.SHOTS_DIR ?? `${HERE}../../.scratch/shots`;
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(`${HERE}../../.env`, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = (process.env.API_URL ?? env.VITE_API_BASE_URL).replace(/\/+$/, '');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const P = { latitude: 37.5512, longitude: 126.9882, accuracy: 8 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (c, l, x = '') => { log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const PW = 'test-password-123';
const id = `test_cap_${Date.now().toString(36).slice(-5)}`;
const s = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: id, password: PW, nickname: '촬영' }) })).json();
if (!s.accessToken) throw new Error('가입 실패');
const TMP = `${HERE}../../.scratch`;
const threeGp = `${TMP}/clip.3gp`;
writeFileSync(threeGp, Buffer.alloc(2048)); // 내용은 상관없음: 형식(확장자)에서 걸러져야 함

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });

async function buryPage(device) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation']);
  const page = await ctx.newPage();
  if (device) await page.emulate(device);
  else await page.setViewport({ width: 1280, height: 900 });
  await page.setGeolocation(P);
  page.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 200)));
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginId', id);
  await page.type('#password', PW);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '로그인').click());
  await page.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  await page.goto(`${APP}/capsules/new`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.media-buttons');
  // 어떤 파일 입력을 열었는지 기록
  await page.evaluate(() => {
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      window.__opened = { accept: this.accept, capture: this.getAttribute('capture'), multiple: this.multiple };
      return click.call(this);
    };
  });
  return { page, ctx };
}
const clickText = (page, sel, t) => page.evaluate((sel, t) => {
  const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(t) && !e.disabled);
  if (el) el.click();
  return !!el;
}, sel, t);
const tiles = (page) => page.$$eval('.media-tile', (els) => els.length);
const message = (page) => page.evaluate(() => document.querySelector('.media-buttons ~ .error-text')?.textContent ?? '');
/** 파일 입력에 페이지 안에서 만든 File을 넣는다 (형식 빈 값·크기 흉내용) */
const putFile = (page, testid, make) => page.evaluate(async (testid, makeSrc) => {
  const file = await new Function(`return (${makeSrc})()`)();
  const input = document.querySelector(`[data-testid="${testid}"]`);
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}, testid, make.toString());

try {
  log('[1] 휴대폰: 버튼 문구와 안내');
  const { page, ctx } = await buryPage(KnownDevices['iPhone 13']);
  const labels = await page.$$eval('.media-buttons button', (els) => els.map((e) => e.textContent.trim()));
  check(labels.length === 3 && labels[2].startsWith('🎙 음성 녹음'), '버튼 3개, "🎙 음성 녹음"', JSON.stringify(labels));
  check(await page.evaluate(() => document.body.innerText.includes('동영상은 2분 · 200MB까지')), '"2분 · 200MB까지" 미리 안내');

  log('[2] 사진 → 시트 → 사진 찍기');
  await clickText(page, '.media-buttons button', '📷 사진');
  await page.waitForSelector('.sheet[aria-label="사진 담기"]');
  const sheet = await page.$eval('.sheet', (e) => e.innerText);
  check(sheet.includes('사진 찍기') && sheet.includes('앨범에서 고르기'), '시트: 사진 찍기 / 앨범에서 고르기', sheet);
  await page.screenshot({ path: `${OUT}/cap-01-sheet.png` });
  let [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 3000 }), clickText(page, '.sheet button', '📷 사진 찍기')]);
  const attrs = await page.evaluate(() => window.__opened);
  check(attrs?.accept === 'image/*' && attrs.capture === 'environment' && !attrs.multiple, '카메라 입력 (accept image/*, capture environment)', JSON.stringify(attrs));
  check(!(await page.$('.sheet')), '고르면 시트 닫힘');
  await chooser.accept([`${HERE}fixture.jpg`]);
  await page.waitForFunction(() => document.querySelectorAll('.media-tile').length === 1, { timeout: 10000 });
  check(true, '찍은 사진이 담김 (축소·회전 처리 거쳐 타일)');
  const photoMime = await page.$eval('.media-tile img', (e) => !!e.src);
  check(photoMime, '미리보기');

  log('[3] 촬영 취소 → 아무 일 없음');
  await clickText(page, '.media-buttons button', '📷 사진');
  await page.waitForSelector('.sheet');
  [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 3000 }), clickText(page, '.sheet button', '📷 사진 찍기')]);
  await chooser.cancel();
  await sleep(400);
  check((await tiles(page)) === 1 && !(await message(page)), '타일 그대로, 메시지 없음');

  log('[4] 형식이 빈 사진(확장자로 판단)');
  await putFile(page, 'photo-camera', async () => {
    const b = await (await fetch(document.querySelector('.media-tile img').src)).blob();
    return new File([b], 'IMG_0001.JPG', { type: '' });
  });
  await page.waitForFunction(() => document.querySelectorAll('.media-tile').length === 2, { timeout: 10000 }).catch(() => {});
  check((await tiles(page)) === 2, 'type이 빈 .JPG도 담김', await message(page));

  log('[5] 동영상: 3GP 거부');
  await clickText(page, '.media-buttons button', '🎬 동영상');
  await page.waitForSelector('.sheet[aria-label="동영상 담기"]');
  check((await page.$eval('.sheet', (e) => e.innerText)).includes('2분, 200MB까지'), '동영상 시트에 2분·200MB 안내');
  await page.screenshot({ path: `${OUT}/cap-02-video-sheet.png` });
  [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 3000 }), clickText(page, '.sheet button', '🎬 동영상 찍기')]);
  const vattrs = await page.evaluate(() => window.__opened);
  check(vattrs?.accept === 'video/*' && vattrs.capture === 'environment', '카메라 입력 (accept video/*, capture environment)', JSON.stringify(vattrs));
  await chooser.accept([threeGp]);
  await sleep(300);
  check((await message(page)).includes('3GP'), '3GP → 안내 메시지', await message(page));
  await putFile(page, 'video-camera', () => new File([new Uint8Array(100)], 'VID_0001.3gp', { type: '' }));
  await sleep(200);
  check((await message(page)).includes('3GP'), '형식이 빈 .3gp도 3GP로 알아봄', await message(page));
  await page.evaluate(() => document.querySelector('.media-buttons').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${OUT}/cap-03-3gp.png` });

  log('[6] 200MB 초과 → 화질 낮추기 안내');
  await putFile(page, 'video-camera', () => {
    const f = new File([new Uint8Array(10)], 'big.mp4', { type: 'video/mp4' });
    Object.defineProperty(f, 'size', { value: 250 * 1024 * 1024 });
    return f;
  });
  await sleep(200);
  const big = await message(page);
  check(big.includes('200MB가 넘었어요') && big.includes('화질'), '용량 초과 메시지', big);

  log('[7] 2분 초과 → 잘라서 다시 올리기 안내, 정상 길이는 담김');
  const clip = await page.evaluate(async () => {
    const type = ['video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return null;
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
    const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(15), { mimeType: type });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    let n = 0;
    const t = setInterval(() => { g.fillStyle = `hsl(${(n += 20) % 360} 80% 50%)`; g.fillRect(0, 0, 160, 120); }, 60);
    rec.start();
    await new Promise((r) => setTimeout(r, 1500));
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    clearInterval(t);
    window.__clip = new Blob(chunks, { type: 'video/mp4' });
    return window.__clip.size;
  });
  if (!clip) {
    check(false, '이 Chrome에서 mp4 녹화를 못 함 (2분 검사 건너뜀)');
  } else {
    // 실제 2분짜리 대신 브라우저가 읽는 길이만 150초로 바꾼다 (검사 경로 확인용)
    await page.evaluate(() => {
      const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration');
      Object.defineProperty(HTMLMediaElement.prototype, 'duration', { configurable: true, get() { return window.__fakeDur ?? d.get.call(this); } });
      window.__fakeDur = 154;
    });
    await putFile(page, 'video-camera', () => new File([window.__clip], 'capturedvideo.MOV', { type: 'video/quicktime' }));
    await page.waitForFunction(() => document.querySelector('.media-buttons ~ .error-text')?.textContent.includes('2분이 넘었어요'), { timeout: 10000 }).catch(() => {});
    const long = await message(page);
    check(long.includes('2분이 넘었어요 (2:34)') && long.includes('잘라서'), '2분 초과 메시지', long);
    await page.evaluate(() => document.querySelector('.media-buttons').scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: `${OUT}/cap-04-too-long.png` });
    await page.evaluate(() => { window.__fakeDur = undefined; });
    await putFile(page, 'video-camera', () => new File([window.__clip], 'capturedvideo.mp4', { type: 'video/mp4' }));
    await page.waitForFunction(() => document.querySelectorAll('.media-tile video').length === 1, { timeout: 10000 }).catch(() => {});
    check((await page.$$('.media-tile video')).length === 1 && !(await message(page)), '정상 길이 동영상은 담기고 메시지 지워짐', await message(page));
  }
  check(await page.evaluate(() => [...document.querySelectorAll('.media-buttons button')].find((b) => b.textContent.includes('동영상')).disabled), '동영상 1개 담기면 버튼 잠김');
  await page.screenshot({ path: `${OUT}/cap-05-filled.png`, fullPage: true });
  await ctx.close();

  log('[8] PC: 시트 없이 바로 파일 선택 (앨범 입력)');
  {
    const { page, ctx } = await buryPage(null);
    const [ch] = await Promise.all([page.waitForFileChooser({ timeout: 3000 }), clickText(page, '.media-buttons button', '📷 사진')]);
    const a = await page.evaluate(() => window.__opened);
    check(!(await page.$('.sheet')) && a?.multiple && !a.capture, 'PC는 시트 없이 앨범(여러 장) 선택', JSON.stringify(a));
    await ch.cancel();
    await ctx.close();
  }
} catch (e) {
  fails++;
  log('  ✗ 예외', e.message);
} finally {
  await browser.close();
}
log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
