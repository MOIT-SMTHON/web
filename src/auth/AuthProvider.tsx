import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { configureApiClient } from '../api/client';
import { authApi } from '../api/endpoints';
import type { User } from '../api/types';
import { postToApp } from '../native/bridge';
import { storage } from '../lib/storage';

interface Session {
  token: string;
  user: User;
}

interface AuthValue {
  user: User | null;
  token: string | null;
  /** 이번 세션에 막 가입했는지 (가입 직후 권한 안내 화면으로 보내기 위해) */
  justSignedUp: boolean;
  login(loginId: string, password: string): Promise<void>;
  signup(loginId: string, password: string, nickname: string): Promise<void>;
  logout(): void;
}

const Ctx = createContext<AuthValue | null>(null);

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
    if (s) storage.set('session', s);
    else storage.remove('session');
    setSession(s);
    postToApp({ type: 'auth', accessToken: s?.token ?? null });
  }, []);

  useEffect(() => {
    handleUnauthorized = () => save(null);
    // 앱이 다시 열렸을 때도 토큰을 알려준다 (로그인 유지)
    if (current) postToApp({ type: 'auth', accessToken: current.token });
  }, [save]);

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      justSignedUp,
      login: async (loginId, password) => {
        const r = await authApi.login({ loginId, password });
        setJustSignedUp(false);
        save({ token: r.accessToken, user: r.user });
      },
      signup: async (loginId, password, nickname) => {
        const r = await authApi.signup({ loginId, password, nickname });
        setJustSignedUp(true);
        save({ token: r.accessToken, user: r.user });
      },
      logout: () => save(null),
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
