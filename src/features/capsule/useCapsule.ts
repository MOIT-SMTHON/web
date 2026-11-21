/**
 * 캡슐 화면 데이터: 이미 볼 수 있으면(내 것·연 것) 내용을, 아니면 주변 단계·잠금 정보를 준다.
 * 열기는 서버가 거리·잠금을 확인한 뒤에만 내용을 준다.
 */
import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client';
import { capsuleApi } from '../../api/endpoints';
import type { CapsuleContent } from '../../api/types';
import { useLocation } from '../../location/LocationProvider';
import { postToApp } from '../../native/bridge';
import { useNearby } from '../map/useNearby';

export type OpenFeedback =
  | { kind: 'wrong'; remaining: number; key: number }
  | { kind: 'lockedOut'; until: number }
  | { kind: 'tooFar'; distance: number }
  | { kind: 'notYet'; openAt: string }
  | { kind: 'error'; message: string };

export function useCapsule(id: number) {
  const loc = useLocation();
  const [content, setContent] = useState<CapsuleContent | null>(null);
  const [status, setStatus] = useState<'loading' | 'content' | 'locked' | 'notFound' | 'error'>('loading');
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [opening, setOpening] = useState(false);
  const [justOpened, setJustOpened] = useState(false);
  const [feedback, setFeedback] = useState<OpenFeedback | null>(null);

  const load = async () => {
    setStatus('loading');
    try {
      setContent(await capsuleApi.get(id));
      setStatus('content');
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'FORBIDDEN') setStatus('locked');
      else if (err.code === 'NOT_FOUND') setStatus('notFound');
      else {
        setLoadError(err);
        setStatus('error');
      }
    }
  };
  useEffect(() => {
    void load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 잠긴 상태일 때만 주변 정보 (단계, 거리, 잠금 방식)
  const nearby = useNearby(status === 'locked' ? loc.coords : null);
  const info = nearby.data?.capsules.find((c) => c.id === id) ?? null;

  const open = async (answer?: string) => {
    if (!loc.coords || opening) return;
    setOpening(true);
    setFeedback(null);
    try {
      const c = await capsuleApi.open(id, {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? undefined,
        answer: answer || undefined,
      });
      setJustOpened(true);
      postToApp({ type: 'refreshGeofences' });
      // 흔들리다 열리는 연출 후 내용
      window.setTimeout(() => {
        setContent(c);
        setStatus('content');
      }, 900);
    } catch (e) {
      const err = e as ApiError;
      switch (err.code) {
        case 'WRONG_ANSWER':
          setFeedback({ kind: 'wrong', remaining: err.data.remainingAttempts ?? 0, key: Date.now() });
          break;
        case 'LOCKED_OUT':
          setFeedback({ kind: 'lockedOut', until: Date.now() + (err.data.retryAfterSec ?? 1800) * 1000 });
          break;
        case 'TOO_FAR':
          setFeedback({ kind: 'tooFar', distance: err.data.distance ?? 0 });
          break;
        case 'NOT_YET':
          setFeedback({ kind: 'notYet', openAt: err.data.openAt ?? '' });
          break;
        default:
          setFeedback({ kind: 'error', message: err.message });
      }
    } finally {
      setOpening(false);
    }
  };

  return { status, content, setContent, loadError, reload: load, info, coordsReady: !!loc.coords, open, opening, justOpened, feedback };
}
