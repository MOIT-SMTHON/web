/**
 * 브라우저 E2E: 지도 내 위치 점의 방향 부채꼴.
 *   센서 없음 → 점만 / 개발자 도구 방향 에뮬레이션(PC) → 회전 / 359°→1° 한 바퀴 안 돎 /
 *   안드로이드식 절대 방향 센서 / GPS 이동 방향(1.5m/s 이상) 우선 / 앱 heading 메시지 최우선·3초 뒤 해제 /
 *   탭 숨김·화면 이동 시 센서 리스너 해제 / 아이폰식 권한 버튼.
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
const P = { latitude: 37.5512, longitude: 126.9882, accuracy: 8 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (c, l, x = '') => { log(`${c ? '  ✓' : '  ✗'} ${l} ${c ? '' : x}`); if (!c) fails++; };
const PW = 'test-password-123';
const id = `test_hd_${Date.now().toString(36).slice(-5)}`;
const signup = await (await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loginId: id, password: PW, nickname: '방향' }) })).json();
if (!signup.accessToken) throw new Error('가입 실패');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });

/** 로그인한 지도 페이지. before: 문서 로드 전에 넣을 스크립트, sensors: 절대 방향 센서 흉내 */
async function mapPage({ before, sensors = false, ua, waitDot = true } = {}) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(APP, ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844 });
  if (ua) await page.setUserAgent(ua);
  page.on('pageerror', (e) => log('    [pageerror]', e.message.slice(0, 200)));
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setGeolocationOverride', P);
  if (sensors) {
    // 휴대폰처럼 북쪽 기준(absolute) 방향 센서가 있는 기기
    for (const type of ['absolute-orientation', 'relative-orientation']) await cdp.send('Emulation.setSensorOverrideEnabled', { enabled: true, type });
  }
  // 센서 리스너 수 세기 (배터리: 화면을 떠나거나 숨기면 0이어야 함)
  await page.evaluateOnNewDocument(() => {
    window.__listeners = { deviceorientation: 0, deviceorientationabsolute: 0 };
    const add = window.addEventListener, rem = window.removeEventListener;
    window.addEventListener = function (t, ...r) { if (t in window.__listeners) window.__listeners[t]++; return add.call(this, t, ...r); };
    window.removeEventListener = function (t, ...r) { if (t in window.__listeners) window.__listeners[t]--; return rem.call(this, t, ...r); };
    // 탭 숨김 흉내
    window.__hidden = false;
    Object.defineProperty(document, 'visibilityState', { get: () => (window.__hidden ? 'hidden' : 'visible') });
  });
  if (before) await page.evaluateOnNewDocument(before);
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginId', id);
  await page.type('#password', PW);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '로그인').click());
  await page.waitForFunction(() => location.pathname === '/', { timeout: 10000 });
  if (waitDot) await page.waitForSelector('.me-dot', { timeout: 15000 });
  return { page, cdp, ctx };
}
/** 부채꼴: { shown, deg(0~360), turn(누적 각도) } */
const cone = (page) => page.evaluate(() => {
  const el = document.querySelector('.me-dot-heading');
  if (!el) return { shown: false };
  const m = /rotate\(([-\d.]+)deg\)/.exec(el.style.transform);
  return { shown: true, deg: Number(el.dataset.heading), turn: m ? Number(m[1]) : NaN };
});
const near = (a, b, tol = 3) => Math.abs((((a - b) % 360) + 540) % 360 - 180) <= tol;
const waitDeg = (page, deg, timeout = 4000) => page.waitForFunction((deg) => {
  const el = document.querySelector('.me-dot-heading');
  if (!el) return false;
  const d = Number(el.dataset.heading);
  return Math.abs(((((d - deg) % 360) + 540) % 360) - 180) <= 3;
}, { timeout }, deg).then(() => true, () => false);
const quat = (alphaDeg) => ({ x: 0, y: 0, z: Math.sin((alphaDeg * Math.PI) / 360), w: Math.cos((alphaDeg * Math.PI) / 360) });

try {
  log('[1] PC, 센서 없음 → 점만');
  {
    const { page, cdp, ctx } = await mapPage();
    await sleep(2000);
    check(!(await cone(page)).shown, '방향 부채꼴 없음 (점만)');
    check(!(await page.$('.map-fab--compass')), '"방향 켜기" 버튼 없음 (아이폰이 아님)');
    await page.screenshot({ path: `${OUT}/hd-01-no-sensor.png` });

    log('[2] 개발자 도구 방향 에뮬레이션 (PC) → 회전');
    await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 90, beta: 70, gamma: 0 });
    check(await waitDeg(page, 270), 'alpha 90 (폰을 세워 듦) → 서쪽 270°', JSON.stringify(await cone(page)));
    await page.screenshot({ path: `${OUT}/hd-02-west.png` });
    await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 10, beta: 0, gamma: 0 }); // 350°
    await waitDeg(page, 350);
    const before = (await cone(page)).turn;
    await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 350, beta: 0, gamma: 0 }); // 10°
    check(await waitDeg(page, 10), '350° → 10°');
    const after = (await cone(page)).turn;
    check(after - before > 0 && after - before < 40, `0°를 넘을 때 한 바퀴 돌지 않음 (누적 ${before.toFixed(0)}° → ${after.toFixed(0)}°)`);

    log('[3] GPS 이동 방향: 1.5m/s 이상이면 나침반보다 우선');
    await cdp.send('Emulation.setGeolocationOverride', { ...P, latitude: P.latitude + 0.0001, heading: 45, speed: 2 });
    check(await waitDeg(page, 45), '걷는 중(2m/s, 45°) → 45°', JSON.stringify(await cone(page)));
    await cdp.send('Emulation.setGeolocationOverride', { ...P, latitude: P.latitude + 0.0002, heading: 45, speed: 0.5 });
    check(await waitDeg(page, 10), '느려지면(0.5m/s) 다시 나침반 10°', JSON.stringify(await cone(page)));
    await cdp.send('Emulation.setGeolocationOverride', { ...P, latitude: P.latitude + 0.0003, heading: 45, speed: 2 });
    check(await waitDeg(page, 45), '다시 걷기 → 45°');
    // 실제 휴대폰처럼 나침반 값은 계속 들어오게 한다 (에뮬레이션은 바꿀 때만 한 번 보냄)
    let a = 350;
    const keep = setInterval(() => { a = a === 350 ? 350.5 : 350; void cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: a, beta: 0, gamma: 0 }); }, 300);
    check(await waitDeg(page, 10, 8000), '멈춰서 위치 갱신이 끊기면 5초 뒤 나침반으로', JSON.stringify(await cone(page)));
    clearInterval(keep);
    await cdp.send('Emulation.setGeolocationOverride', { ...P, heading: NaN, speed: 3 }).catch(() => {});

    log('[4] 배터리: 탭이 숨겨지거나 지도를 떠나면 센서 해제');
    const on = await page.evaluate(() => ({ ...window.__listeners }));
    check(on.deviceorientation > 0, '지도에선 센서를 들음', JSON.stringify(on));
    await page.evaluate(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300);
    const hidden = await page.evaluate(() => ({ ...window.__listeners }));
    check(hidden.deviceorientation === 0 && hidden.deviceorientationabsolute === 0, '탭 숨김 → 리스너 0', JSON.stringify(hidden));
    await page.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300);
    check((await page.evaluate(() => window.__listeners.deviceorientation)) > 0, '다시 보이면 다시 들음');
    await page.waitForFunction(() => !document.querySelector('.capsule-intro'), { timeout: 10000 }); // 로그인 연출이 끝난 뒤
  await page.click('a.tab-bar-item[href="/me"]');
    await page.waitForFunction(() => location.pathname === '/me');
    await sleep(300);
    const away = await page.evaluate(() => ({ ...window.__listeners }));
    check(away.deviceorientation === 0 && away.deviceorientationabsolute === 0, '다른 화면으로 가면 리스너 0', JSON.stringify(away));
    await ctx.close();
  }

  log('[5] 휴대폰처럼 절대 방향(북쪽 기준) 센서');
  {
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
    const { page, cdp, ctx } = await mapPage({ sensors: true, ua });
    await cdp.send('Emulation.setSensorOverrideReadings', { type: 'absolute-orientation', reading: { quaternion: quat(90) } });
    check(await waitDeg(page, 270), 'deviceorientationabsolute alpha 90 → 270°', JSON.stringify(await cone(page)));
    // 상대값(북쪽 기준 아님)이 다르게 와도 휴대폰에선 무시
    await cdp.send('Emulation.setSensorOverrideReadings', { type: 'relative-orientation', reading: { quaternion: quat(0) } });
    await sleep(800);
    check(near((await cone(page)).deg, 270), '휴대폰에선 상대 방향 값은 쓰지 않음', JSON.stringify(await cone(page)));
    await page.screenshot({ path: `${OUT}/hd-03-android.png` });
    await ctx.close();
  }

  log('[6] 앱(웹뷰) heading 메시지가 최우선, 3초 안 오면 해제');
  {
    const { page, ctx } = await mapPage({
      before: () => {
        window.ReactNativeWebView = { postMessage: () => {} };
      },
      waitDot: false, // 앱 안에서는 위치도 앱 메시지로만 온다
    });
    const send = (m) => page.evaluate((m) => document.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(m) })), m);
    await page.waitForSelector('.kmap-canvas > div', { timeout: 15000 });
    await send({ type: 'location', coords: { latitude: 37.5512, longitude: 126.9882, accuracy: 8, heading: 200, speed: 3 } });
    await page.waitForSelector('.me-dot', { timeout: 5000 });
    check(await waitDeg(page, 200), '앱 location의 heading·speed(3m/s) → GPS 방향 200°', JSON.stringify(await cone(page)));
    await send({ type: 'heading', heading: 120, source: 'compass' });
    check(await waitDeg(page, 120), '앱 heading 메시지(120°)가 GPS보다 우선', JSON.stringify(await cone(page)));
    await send({ type: 'heading', heading: 'abc' });
    await sleep(300);
    check(near((await cone(page)).deg, 120), '잘못된 heading 메시지는 무시');
    await sleep(3600);
    check(near((await cone(page)).deg, 200), '3초 넘게 안 오면 다른 값(GPS 200°)으로', JSON.stringify(await cone(page)));
    await ctx.close();
  }

  log('[7] 아이폰식 권한: "방향 켜기" → 허용 → webkitCompassHeading');
  {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const { page, ctx } = await mapPage({
      ua,
      before: () => {
        // 아이폰 흉내: 권한 전에는 방향 이벤트가 아예 안 온다 (브라우저 자체 이벤트를 막음). 허용은 이 탭 세션 동안 유지
        window.__asked = 0;
        window.__granted = sessionStorage.getItem('granted') === '1';
        DeviceOrientationEvent.requestPermission = async () => { window.__asked++; window.__granted = true; sessionStorage.setItem('granted', '1'); return 'granted'; };
        const add = window.addEventListener, rem = window.removeEventListener, wrapped = new WeakMap();
        window.addEventListener = function (t, h, ...r) {
          if (t === 'deviceorientation' || t === 'deviceorientationabsolute') {
            const w = (e) => { if (e.isTrusted && !window.__granted) return; if (e.isTrusted) return; h(e); }; // 실제 이벤트는 크롬 것이라 버리고, 테스트가 만든 이벤트만
            wrapped.set(h, w);
            return add.call(this, t, w, ...r);
          }
          return add.call(this, t, h, ...r);
        };
        window.removeEventListener = function (t, h, ...r) { return rem.call(this, t, wrapped.get(h) ?? h, ...r); };
      },
    });
    await page.waitForSelector('.map-fab--compass', { timeout: 5000 }).catch(() => {});
    check(!!(await page.$('.map-fab--compass')), '허용 전: "방향 켜기" 버튼');
    await page.screenshot({ path: `${OUT}/hd-04-ios-button.png` });
    await page.waitForFunction(() => !document.querySelector('.capsule-intro'), { timeout: 10000 }); // 로그인 연출이 끝난 뒤
    await page.click('.map-fab--compass');
    await sleep(300);
    check((await page.evaluate(() => window.__asked)) === 1, '버튼을 누르면 권한 요청');
    const fire = (h) => page.evaluate((h) => {
      const e = new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 60, gamma: 0 });
      Object.defineProperty(e, 'webkitCompassHeading', { value: h });
      window.dispatchEvent(e);
    }, h);
    for (let i = 0; i < 30; i++) { await fire(300); await sleep(16); }
    check(await waitDeg(page, 300), 'webkitCompassHeading 300 → 300°', JSON.stringify(await cone(page)));
    check(!(await page.$('.map-fab--compass')), '허용 뒤 버튼 사라짐');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('.me-dot');
    for (let i = 0; i < 10; i++) { await fire(300); await sleep(16); }
    await sleep(1800);
    check(!(await page.$('.map-fab--compass')) && (await page.evaluate(() => window.__asked)) === 0, '다시 열어도 값이 오면 다시 묻지 않음');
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
