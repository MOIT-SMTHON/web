import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, configureApiClient } from '../api/client';
import { authApi } from '../api/endpoints';
import type { User } from '../api/types';
import { postToApp } from '../native/bridge';
import { requestPersistentStorage, storage } from '../lib/storage';
import { forgetPushOnLogout, resyncPush } from '../lib/push';

interface Session {
  token: string;
  user: User;
  /** 토큰을 받은 시각(ms). 오래되면 새 토큰으로 바꾼다 (로그인 유지) */
  issuedAt?: number;
}

interface AuthValue {
  user: User | null;
  token: string | null;
  /** 이번 세션에 막 가입했는지 (가입 직후 권한 안내 화면으로 보내기 위해) */
  justSignedUp: boolean;
  login(loginId: string, password: string): Promise<void>;
  signup(loginId: string, password: string, nickname: string): Promise<void>;
  logout(): Promise<void>;
  /** 닉네임·프로필 사진을 바꾼 뒤 저장된 내 정보도 바꾼다 */
  updateUser(u: User): void;
}

const Ctx = createContext<AuthValue | null>(null);

/** 토큰은 30일. 받은 지 12시간이 지났으면 앱을 열거나 다시 볼 때 새 토큰으로 바꿔서, 쓰는 동안은 로그아웃되지 않게 한다 */
const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;

/** 마지막으로 로그인한 아이디 (로그인이 풀려도 아이디는 채워 두려고) */
export const LAST_LOGIN_ID_KEY = 'lastLoginId';

// 모듈 수준에 두어 API 클라이언트가 렌더와 상관없이 최신 토큰을 읽게 한다
let current: Session | null = storage.get<Session | null>('session', null);
let handleUnauthorized: () => void = () => {};
// 자식 컴포넌트의 effect가 먼저 돌아도 토큰을 읽을 수 있게 모듈 로드 시점에 연결
configureApiClient({ getToken: () => current?.token ?? null, onUnauthorized: () => handleUnauthorized() });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(current);
  const [justSignedUp, setJustSignedUp] = useState(false);

  const save = useCallback((s: Session | null) => {
    current = s;
    if (s) {
      storage.set('session', s);
      storage.set(LAST_LOGIN_ID_KEY, s.user.loginId);
      requestPersistentStorage();
    } else storage.remove('session');
    setSession(s);
    postToApp({ type: 'auth', accessToken: s?.token ?? null });
  }, []);

  useEffect(() => {
    handleUnauthorized = () => save(null);
    // 앱이 다시 열렸을 때도 토큰을 알려준다 (로그인 유지)
    if (current) postToApp({ type: 'auth', accessToken: current.token });
  }, [save]);

  // 로그인 유지: 앱을 열 때·다시 화면에 돌아올 때 토큰이 오래됐으면 갱신
  useEffect(() => {
    let running = false;
    const refreshIfStale = async () => {
      const s = current;
      if (!s || running) return;
      if (s.issuedAt && Date.now() - s.issuedAt < REFRESH_AFTER_MS) return;
      running = true;
      try {
        const r = await authApi.refresh();
        // 그 사이 로그아웃·다른 계정 로그인이 없었을 때만 반영
        if (current?.token === s.token) save({ token: r.accessToken, user: r.user, issuedAt: Date.now() });
      } catch (e) {
        // 401이면 api 클라이언트가 이미 로그아웃시킴. 네트워크 오류 등은 다음 기회에 다시
        if (!(e instanceof ApiError)) console.warn('token refresh failed', e);
      } finally {
        running = false;
      }
    };
    void refreshIfStale();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshIfStale();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [save]);

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      justSignedUp,
      login: async (loginId, password) => {
        const r = await authApi.login({ loginId, password });
        setJustSignedUp(false);
        save({ token: r.accessToken, user: r.user, issuedAt: Date.now() });
        void resyncPush();
      },
      signup: async (loginId, password, nickname) => {
        const r = await authApi.signup({ loginId, password, nickname });
        setJustSignedUp(true);
        save({ token: r.accessToken, user: r.user, issuedAt: Date.now() });
      },
      logout: async () => {
        await forgetPushOnLogout(); // 토큰이 있을 때 서버 구독부터 지운다
        save(null);
      },
      updateUser: (u) => {
        if (current) save({ ...current, user: { id: u.id, loginId: u.loginId, nickname: u.nickname, profileImageUrl: u.profileImageUrl } });
      },
    }),
    [session, save, justSignedUp],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있어요');
  return v;
}
