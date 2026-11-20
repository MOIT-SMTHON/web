/**
 * 배포된 백엔드에 실제로 요청해 핵심 흐름을 확인하는 스모크 테스트.
 *   가입(test_ 계정 2개) → 서로 팔로우(친구) → 사진 업로드 + 묻기(질문 잠금) →
 *   가상 위치로 450 → 350 → 150 → 50m 이동하며 nearby 단계 확인 → 틀린 답 → 맞는 답으로 열기 →
 *   사진 URL 열람 → known / me/opened 확인 → PIN 잠금 + 핀 위치(500m 규칙) 확인.
 * 프론트와 같은 API 순서를 따른다. 실행: node scripts/e2e-smoke.mjs [사진경로]
 * 만든 계정 아이디는 모두 test_로 시작한다 (나중에 지우기 쉽게).
 */
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const BASE = env.VITE_API_BASE_URL.replace(/\/+$/, '');
const photoPath = process.argv[2];

let ok = 0;
let fail = 0;
const check = (cond, label, extra = '') => {
  if (cond) { ok++; console.log(`  ✓ ${label}`); }
  else { fail++; console.log(`  ✗ ${label} ${extra}`); }
};

async function call(method, path, { token, body, query } = {}) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null)).toString() : '';
  const res = await fetch(BASE + path + qs, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : undefined; } catch { json = text; }
  return { status: res.status, json };
}

// 기준점 (성수동 근처). 북쪽으로 meters 만큼 떨어진 점
const A = { lat: 37.5446, lng: 127.0559 };
const north = (m) => ({ lat: A.lat + m / 111320, lng: A.lng });

const suffix = Date.now().toString(36).slice(-6);
const ida = `test_a_${suffix}`;
const idb = `test_b_${suffix}`;
const PW = 'test-password-123';

console.log(`API: ${BASE.replace(/\/\/([^/]+)/, '//$1')}`);
console.log(`\n[1] 가입·로그인 (${ida}, ${idb})`);
const sa = await call('POST', '/auth/signup', { body: { loginId: ida, password: PW, nickname: '테스트A' } });
const sb = await call('POST', '/auth/signup', { body: { loginId: idb, password: PW, nickname: '테스트B' } });
check(sa.status === 200 && sa.json.accessToken, '가입 A', JSON.stringify(sa.json));
check(sb.status === 200 && sb.json.accessToken, '가입 B', JSON.stringify(sb.json));
const dup = await call('POST', '/auth/signup', { body: { loginId: ida, password: PW, nickname: 'dup' } });
check(dup.status === 409 && dup.json.code === 'DUPLICATE_LOGIN_ID', '중복 아이디 409');
const la = await call('POST', '/auth/login', { body: { loginId: ida, password: PW } });
check(la.status === 200, '로그인 A');
const bad = await call('POST', '/auth/login', { body: { loginId: ida, password: 'wrong-password' } });
check(bad.status === 401, '틀린 비밀번호 401');
const TA = la.json.accessToken;
const TB = sb.json.accessToken;
const userA = sa.json.user;
const userB = sb.json.user;

console.log('\n[2] 친구 (서로 팔로우)');
const found = await call('GET', '/users/search', { token: TA, query: { loginId: idb } });
check(found.status === 200 && found.json.id === userB.id, 'A가 B를 아이디로 찾음');
const f1 = await call('POST', `/follows/${userB.id}`, { token: TA });
check(f1.status === 200 && f1.json.iFollow && !f1.json.friend, 'A → B 팔로우 (아직 친구 아님)');
const f2 = await call('POST', `/follows/${userA.id}`, { token: TB });
check(f2.status === 200 && f2.json.friend, 'B → A 팔로우 → 친구');
const fl = await call('GET', '/friends', { token: TA });
check(fl.json.friends?.some((u) => u.id === userB.id), 'A의 친구 목록에 B');

console.log('\n[3] 묻기 (사진 업로드 + 질문 잠금)');
const qs = await call('GET', '/lock-questions');
check(qs.status === 200 && qs.json.questions.length > 0, `잠금 질문 ${qs.json.questions?.length}개`);
const q = qs.json.questions.find((x) => x.answerType === 'DATE6') ?? qs.json.questions[0];
const answer = q.answerType === 'DATE6' ? '010816' : q.choices[0];
const wrong = q.answerType === 'DATE6' ? '991231' : q.choices[1];

const media = [];
if (photoPath) {
  const bytes = readFileSync(photoPath);
  const pre = await call('POST', '/uploads/presign', { token: TA, body: { files: [{ mediaType: 'PHOTO', mimeType: 'image/jpeg', sizeBytes: bytes.length }] } });
  check(pre.status === 200 && pre.json.uploads?.length === 1, '서명 URL 발급');
  const up = await fetch(pre.json.uploads[0].uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: bytes });
  check(up.ok, `R2 업로드 (${up.status})`);
  media.push({ mediaType: 'PHOTO', objectKey: pre.json.uploads[0].objectKey, mimeType: 'image/jpeg', sizeBytes: bytes.length, sortOrder: 0 });
}
const empty = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 10, location: { source: 'CURRENT' }, media: [], visibility: 'FRIENDS', lock: { type: 'NONE' } } });
check(empty.status === 400, '빈 캡슐은 막힘 (400)');
const created = await call('POST', '/capsules', {
  token: TA,
  body: {
    lat: A.lat, lng: A.lng, accuracy: 10,
    location: { source: 'CURRENT' },
    placeName: '스모크 테스트 장소',
    body: '프론트 스모크 테스트로 묻은 추억',
    media,
    visibility: 'FRIENDS',
    lock: { type: 'QUESTION', questionId: q.id, answer },
  },
});
check(created.status === 201 && created.json.id, `묻기 성공 id=${created.json?.id}`, JSON.stringify(created.json));
const cid = created.json.id;

console.log('\n[4] 발견 (B가 가상 위치로 다가감)');
const stageAt = async (m) => {
  const p = north(m);
  const r = await call('GET', '/capsules/nearby', { token: TB, query: { lat: p.lat, lng: p.lng, accuracy: 5 } });
  return { item: r.json.capsules?.find((c) => c.id === cid), nearest: r.json.nearestDistance };
};
const s450 = await stageAt(450);
check(!s450.item, '450m: 표시 없음');
const s350 = await stageAt(350);
check(s350.item?.stage === 'FOG' && s350.item.fog && s350.item.lat == null && !s350.item.owner, '350m: FOG (좌표·묻은 사람 없음, 안개 원만)', JSON.stringify(s350.item));
const s150 = await stageAt(150);
check(s150.item?.stage === 'REVEALED' && s150.item.lat != null, '150m: REVEALED (정확한 좌표)', JSON.stringify(s150.item));
const s50 = await stageAt(50);
check(s50.item?.stage === 'OPENABLE' && s50.item.lock?.type === 'QUESTION' && s50.item.lock.question, '50m: OPENABLE + 잠금 질문', JSON.stringify(s50.item));

console.log('\n[5] 열기 (잠금)');
const p150 = north(150);
const far = await call('POST', `/capsules/${cid}/open`, { token: TB, body: { lat: p150.lat, lng: p150.lng, accuracy: 5, answer } });
check(far.status === 422 && far.json.code === 'TOO_FAR', '150m에서 열기 → TOO_FAR');
const p50 = north(50);
const w = await call('POST', `/capsules/${cid}/open`, { token: TB, body: { lat: p50.lat, lng: p50.lng, accuracy: 5, answer: wrong } });
check(w.status === 400 && w.json.code === 'WRONG_ANSWER' && w.json.data?.remainingAttempts === 4, `틀린 답 → 남은 기회 ${w.json.data?.remainingAttempts}`);
const before = await call('GET', `/capsules/${cid}`, { token: TB });
check(before.status === 403, '열기 전 다시 보기 → 403');
const o = await call('POST', `/capsules/${cid}/open`, { token: TB, body: { lat: p50.lat, lng: p50.lng, accuracy: 5, answer } });
check(o.status === 200 && o.json.body, '맞는 답 → 내용', JSON.stringify(o.json).slice(0, 200));
if (photoPath) {
  const url = o.json.media?.[0]?.url;
  const img = url ? await fetch(url) : null;
  check(img?.ok && (img.headers.get('content-type') ?? '').startsWith('image/'), `사진 열람 (${img?.status}, ${img?.headers.get('content-type')})`);
}
const after = await call('GET', `/capsules/${cid}`, { token: TB });
check(after.status === 200, '연 뒤 다시 보기 가능');
const s50b = await stageAt(50);
check(s50b.item?.stage === 'OPENED', '연 뒤 nearby 단계 OPENED');

console.log('\n[6] 지도용 known / 목록');
const knownB = await call('GET', '/capsules/known', { token: TB });
check(knownB.json.capsules?.some((c) => c.id === cid && c.stage === 'OPENED'), 'B known에 OPENED');
const knownA = await call('GET', '/capsules/known', { token: TA });
check(knownA.json.capsules?.some((c) => c.id === cid && c.stage === 'MINE'), 'A known에 MINE');
const openedB = await call('GET', '/me/opened', { token: TB });
check(openedB.json.capsules?.[0]?.id === cid, 'B /me/opened 맨 위');
const mineA = await call('GET', '/me/capsules', { token: TA });
check(mineA.json.capsules?.[0]?.id === cid && mineA.json.capsules[0].openedCount === 1, 'A /me/capsules, 연 친구 1명');
const meA = await call('GET', '/me', { token: TA });
check(meA.json.stats?.buriedCount === 1 && meA.json.stats.openedByFriendsCount === 1, `A 통계 ${JSON.stringify(meA.json.stats)}`);
const ownerView = await call('GET', `/capsules/${cid}`, { token: TA });
check(ownerView.json.opens?.some((x) => x.user.id === userB.id), 'A가 보는 내 캡슐에 B가 연 기록');

console.log('\n[7] 핀 위치(500m 규칙) + PIN 잠금 + 나만 보기');
const pin600 = north(600);
const tooFarPin = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'PIN', lat: pin600.lat, lng: pin600.lng }, body: 'far', visibility: 'FRIENDS', lock: { type: 'NONE' } } });
check(tooFarPin.status === 422 && tooFarPin.json.code === 'TOO_FAR', '600m 밖 핀 → TOO_FAR');
const pin300 = north(-300);
const pinCap = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'PIN', lat: pin300.lat, lng: pin300.lng }, body: 'PIN 잠금 테스트', visibility: 'FRIENDS', lock: { type: 'PIN', pin: '1234' } } });
check(pinCap.status === 201, '300m 핀 위치에 PIN 잠금 캡슐');
const atPin = await call('GET', '/capsules/nearby', { token: TB, query: { lat: pin300.lat, lng: pin300.lng, accuracy: 5 } });
const pinItem = atPin.json.capsules?.find((c) => c.id === pinCap.json.id);
check(pinItem?.stage === 'OPENABLE' && pinItem.lock?.type === 'PIN', '핀 자리에서 OPENABLE + PIN');
const pinOpen = await call('POST', `/capsules/${pinCap.json.id}/open`, { token: TB, body: { lat: pin300.lat, lng: pin300.lng, accuracy: 5, answer: '1234' } });
check(pinOpen.status === 200, 'PIN 1234로 열기');
const priv = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, body: '나만 보기', visibility: 'PRIVATE', lock: { type: 'NONE' } } });
const privNear = await call('GET', '/capsules/nearby', { token: TB, query: { lat: A.lat, lng: A.lng, accuracy: 5 } });
check(priv.status === 201 && !privNear.json.capsules?.some((c) => c.id === priv.json.id), '나만 보기 캡슐은 B에게 안 보임');

console.log('\n[8] 음성 업로드 + 미디어 한도');
const putFake = async (mediaType, mimeType, size) => {
  const pre = await call('POST', '/uploads/presign', { token: TA, body: { files: [{ mediaType, mimeType, sizeBytes: size }] } });
  if (pre.status !== 200) return { pre };
  const up = await fetch(pre.json.uploads[0].uploadUrl, { method: 'PUT', headers: { 'Content-Type': mimeType }, body: new Uint8Array(size) });
  return { pre, up, key: pre.json.uploads[0].objectKey };
};
for (const mime of ['audio/mp4', 'audio/webm']) {
  const a = await putFake('AUDIO', mime, 2048);
  const c = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, media: [{ mediaType: 'AUDIO', objectKey: a.key, mimeType: mime, sizeBytes: 2048, durationSec: 3, sortOrder: 0 }], visibility: 'PRIVATE', lock: { type: 'NONE' } } });
  check(a.up?.ok && c.status === 201, `음성(${mime}) 업로드 + 묻기`, JSON.stringify(c.json));
}
const v = await putFake('VIDEO', 'video/mp4', 4096);
const longVideo = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, media: [{ mediaType: 'VIDEO', objectKey: v.key, mimeType: 'video/mp4', sizeBytes: 4096, durationSec: 121, sortOrder: 0 }], visibility: 'PRIVATE', lock: { type: 'NONE' } } });
check(longVideo.status === 400, '2분 넘는 동영상은 막힘 (400)');
const six = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, media: Array.from({ length: 6 }, (_, i) => ({ mediaType: 'PHOTO', objectKey: `x/${i}.jpg`, mimeType: 'image/jpeg', sizeBytes: 10, sortOrder: i })), visibility: 'PRIVATE', lock: { type: 'NONE' } } });
check(six.status === 400, '사진 6장은 막힘 (400)');

console.log('\n[9] 5번 틀리면 대기 + 일부 친구 공개');
const lockCap = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, body: '잠금 대기 테스트', visibility: 'FRIENDS', lock: { type: 'PIN', pin: '4321' } } });
let last;
for (let i = 0; i < 5; i++) last = await call('POST', `/capsules/${lockCap.json.id}/open`, { token: TB, body: { lat: A.lat, lng: A.lng, accuracy: 5, answer: '0000' } });
check(last.status === 423 && last.json.code === 'LOCKED_OUT' && last.json.data?.retryAfterSec > 0, `5번째 틀림 → LOCKED_OUT (${last.json.data?.retryAfterSec}s)`, JSON.stringify(last.json));
const right = await call('POST', `/capsules/${lockCap.json.id}/open`, { token: TB, body: { lat: A.lat, lng: A.lng, accuracy: 5, answer: '4321' } });
check(right.status === 423, '대기 중엔 맞는 답도 막힘');
const idc = `test_c_${suffix}`;
const sc = await call('POST', '/auth/signup', { body: { loginId: idc, password: PW, nickname: '테스트C' } });
const TC = sc.json.accessToken;
await call('POST', `/follows/${sc.json.user.id}`, { token: TA });
await call('POST', `/follows/${userA.id}`, { token: TC });
const sel = await call('POST', '/capsules', { token: TA, body: { lat: A.lat, lng: A.lng, accuracy: 5, location: { source: 'CURRENT' }, body: 'B에게만', visibility: 'SELECTED', viewerIds: [userB.id], lock: { type: 'NONE' } } });
const nb = await call('GET', '/capsules/nearby', { token: TB, query: { lat: A.lat, lng: A.lng, accuracy: 5 } });
const nc = await call('GET', '/capsules/nearby', { token: TC, query: { lat: A.lat, lng: A.lng, accuracy: 5 } });
check(sel.status === 201 && nb.json.capsules.some((c) => c.id === sel.json.id), '선택한 친구 B에게 보임');
check(!nc.json.capsules.some((c) => c.id === sel.json.id) && nc.json.capsules.some((c) => c.id === lockCap.json.id), '선택 안 한 친구 C에겐 안 보임 (친구 전체 캡슐은 보임)');

console.log(`\n결과: ${ok}개 통과, ${fail}개 실패`);
console.log(`테스트 계정: ${ida}, ${idb}, test_c_${suffix} (비밀번호 ${PW})`);
process.exit(fail ? 1 : 0);
