/**
 * 묻기 화면 상태와 저장 흐름.
 * 저장 = (1) 아직 안 올린 파일만 서명 URL 받기 → (2) R2에 직접 PUT(파일별 진행률) → (3) 캡슐 만들기.
 * 업로드에 실패한 파일만 다시 올릴 수 있다.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, uploadToSignedUrl } from '../../api/client';
import { capsuleApi, uploadApi } from '../../api/endpoints';
import type { BuryLocation, LockQuestion, MediaItemInput, MediaType, User, Visibility } from '../../api/types';
import { isAnswerComplete } from '../../components/lock/LockAnswerInput';
import { distanceM } from '../../lib/geo';
import { BURY_PICK_RADIUS_M, MAX_ACCURACY_BONUS_M } from '../../lib/stages';
import { useLocation, toLatLng } from '../../location/LocationProvider';
import type { LatLng } from '../../location/types';
import { postToApp } from '../../native/bridge';
import { LIMITS } from './media';

export interface MediaDraft {
  localId: string;
  type: MediaType;
  blob: Blob;
  mime: string;
  durationSec?: number;
  previewUrl: string;
  status: 'ready' | 'uploading' | 'uploaded' | 'error';
  progress: number;
  objectKey?: string;
  error?: string;
}

export type LocationMode = 'CURRENT' | 'PIN' | 'PLACE';
export interface PickedPlace {
  id: string;
  name: string;
  address: string;
  position: LatLng;
}

export type LockMode = 'NONE' | 'QUESTION' | 'PIN' | 'CUSTOM';

let seq = 0;
const newId = () => `m${Date.now()}-${seq++}`;

export function useBuryForm() {
  const loc = useLocation();
  const me = loc.coords ? toLatLng(loc.coords) : null;

  const [mode, setMode] = useState<LocationMode>('CURRENT');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [body, setBody] = useState('');
  const [media, setMedia] = useState<MediaDraft[]>([]);
  const [visibility, setVisibility] = useState<Visibility>('FRIENDS');
  const [viewers, setViewers] = useState<User[]>([]);
  const [lockMode, setLockMode] = useState<LockMode>('NONE');
  const [question, setQuestion] = useState<LockQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [openAt, setOpenAt] = useState(''); // datetime-local 값 ('' = 시간 잠금 없음)
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<number | null>(null);

  // 미리보기 URL 정리
  const mediaRef = useRef(media);
  mediaRef.current = media;
  useEffect(() => () => mediaRef.current.forEach((m) => URL.revokeObjectURL(m.previewUrl)), []);

  /** 실제로 묻을 좌표 */
  const target: LatLng | null = mode === 'CURRENT' ? me : mode === 'PIN' ? pin : (place?.position ?? null);
  const targetDistance = me && target ? distanceM(me, target) : null;
  const allowedRadius = BURY_PICK_RADIUS_M + Math.min(loc.coords?.accuracy ?? 0, MAX_ACCURACY_BONUS_M);
  const tooFar = mode !== 'CURRENT' && targetDistance != null && targetDistance > allowedRadius;

  const counts = useMemo(() => {
    const c = { PHOTO: 0, VIDEO: 0, AUDIO: 0 };
    media.forEach((m) => c[m.type]++);
    return c;
  }, [media]);

  const addMedia = (d: Omit<MediaDraft, 'localId' | 'status' | 'progress' | 'previewUrl'>) => {
    setMedia((cur) => [...cur, { ...d, localId: newId(), status: 'ready', progress: 0, previewUrl: URL.createObjectURL(d.blob) }]);
  };
  const removeMedia = (localId: string) =>
    setMedia((cur) => {
      const m = cur.find((x) => x.localId === localId);
      if (m) URL.revokeObjectURL(m.previewUrl);
      return cur.filter((x) => x.localId !== localId);
    });
  const patch = (localId: string, p: Partial<MediaDraft>) => setMedia((cur) => cur.map((m) => (m.localId === localId ? { ...m, ...p } : m)));

  // 검사 (화면에서 먼저 막고, 서버도 다시 검사)
  const problems: string[] = [];
  if (!me) problems.push('내 위치를 찾는 중이에요');
  if (!body.trim() && media.length === 0) problems.push('글이나 사진·동영상·음성 중 하나는 담아 주세요');
  if (body.length > LIMITS.BODY) problems.push('글은 1,000자까지예요');
  if (mode === 'PIN' && !pin) problems.push('지도를 눌러 묻을 곳을 정해 주세요');
  if (mode === 'PLACE' && !place) problems.push('장소를 검색해서 골라 주세요');
  if (tooFar) problems.push('지금 있는 곳에서 500m 안에만 묻을 수 있어요');
  if (visibility === 'SELECTED' && viewers.length === 0) problems.push('추억을 볼 친구를 한 명 이상 골라 주세요');
  if (lockMode === 'QUESTION' && (!question || !isAnswerComplete(question, answer))) problems.push('잠금 질문과 답을 정해 주세요');
  if (lockMode === 'CUSTOM' && !customQuestion.trim()) problems.push('잠금 질문을 적어 주세요');
  if (lockMode === 'CUSTOM' && !isAnswerComplete({ id: null, text: '', answerType: 'TEXT' }, answer)) problems.push('질문의 답을 1~30자로 적어 주세요');
  if (lockMode === 'PIN' && !isAnswerComplete('PIN', pinCode)) problems.push('비밀번호 숫자 4자리를 넣어 주세요');
  if (openAt && new Date(openAt).getTime() <= Date.now()) problems.push('열리는 시간은 지금 이후여야 해요');

  async function uploadPending(): Promise<boolean> {
    const todo = mediaRef.current.filter((m) => m.status === 'ready' || m.status === 'error');
    if (!todo.length) return true;
    let uploads;
    try {
      uploads = await uploadApi.presign(todo.map((m) => ({ mediaType: m.type, mimeType: m.mime, sizeBytes: m.blob.size })));
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
    const results = await Promise.allSettled(
      todo.map(async (m, i) => {
        const u = uploads[i];
        patch(m.localId, { status: 'uploading', progress: 0, error: undefined });
        try {
          await uploadToSignedUrl(u.uploadUrl, m.blob, m.mime, (p) => patch(m.localId, { progress: p }));
          patch(m.localId, { status: 'uploaded', progress: 1, objectKey: u.objectKey });
          // ref도 즉시 갱신 (아래 create에서 읽음)
          mediaRef.current = mediaRef.current.map((x) => (x.localId === m.localId ? { ...x, status: 'uploaded', objectKey: u.objectKey } : x));
        } catch (e) {
          patch(m.localId, { status: 'error', error: (e as Error).message });
          throw e;
        }
      }),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed) setError(`${failed}개 파일을 올리지 못했어요. [다시 시도]를 누르면 실패한 파일만 다시 올려요`);
    return failed === 0;
  }

  async function submit() {
    if (problems.length || submitting || !me || !loc.coords) return;
    setSubmitting(true);
    setError(null);
    try {
      if (!(await uploadPending())) return;
      const order = { PHOTO: 0, VIDEO: 0, AUDIO: 0 };
      const mediaInput: MediaItemInput[] = mediaRef.current.map((m) => ({
        mediaType: m.type,
        objectKey: m.objectKey!,
        mimeType: m.mime,
        sizeBytes: m.blob.size,
        durationSec: m.durationSec,
        sortOrder: order[m.type]++,
      }));
      const location: BuryLocation =
        mode === 'CURRENT'
          ? { source: 'CURRENT' }
          : mode === 'PIN'
            ? { source: 'PIN', lat: pin!.lat, lng: pin!.lng }
            : { source: 'PLACE', lat: place!.position.lat, lng: place!.position.lng, kakaoPlaceId: place!.id };
      const r = await capsuleApi.create({
        lat: me.lat,
        lng: me.lng,
        accuracy: loc.coords.accuracy ?? undefined,
        location,
        placeName: placeName.trim() || undefined,
        body: body.trim() || undefined,
        media: mediaInput,
        visibility,
        viewerIds: visibility === 'SELECTED' ? viewers.map((v) => v.id) : undefined,
        lock:
          lockMode === 'QUESTION'
            ? { type: 'QUESTION', questionId: question!.id!, answer }
            : lockMode === 'CUSTOM'
              ? { type: 'CUSTOM', customQuestion: customQuestion.trim(), answer }
              : lockMode === 'PIN'
                ? { type: 'PIN', pin: pinCode }
                : { type: 'NONE' },
        openAt: openAt ? new Date(openAt).toISOString() : undefined,
      });
      postToApp({ type: 'refreshGeofences' });
      setCreatedId(r.id);
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'TOO_FAR') setError('지금 있는 곳에서 500m 안에만 묻을 수 있어요');
      else setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return {
    loc, me,
    mode, setMode, pin, setPin, place, setPlace, target, targetDistance, tooFar,
    placeName, setPlaceName, body, setBody,
    media, counts, addMedia, removeMedia,
    visibility, setVisibility, viewers, setViewers,
    lockMode, setLockMode, question, setQuestion, answer, setAnswer, customQuestion, setCustomQuestion, pinCode, setPinCode,
    openAt, setOpenAt,
    problems, submit, submitting, error, setError, createdId,
  };
}

export type BuryForm = ReturnType<typeof useBuryForm>;
