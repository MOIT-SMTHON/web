import { useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../api/client';
import { LAST_LOGIN_ID_KEY, useAuth } from '../../auth/AuthProvider';
import { storage, storageWorks } from '../../lib/storage';
import { isIOS, isStandalone } from '../../lib/platform';
import wordmark from '../../assets/wordmark.webp';
import { ClosedCapsuleArt } from './CapsuleArt';
import { cancelIntro, holdForIntro, playCapsuleOpen, useIntroPhase } from './CapsuleOpenIntro';
import './auth.css';

const LOGIN_ID_RE = /^[a-z0-9_]{4,20}$/;

/** 로그인이 유지되지 않을 수 있는 환경 안내 */
function PersistNotice() {
  if (!storageWorks()) {
    return (
      <p className="auth-notice" role="note">
        이 브라우저는 로그인 정보를 저장하지 못해요. 개인정보 보호(시크릿) 모드라면 일반 모드로 열어 주세요.
        {isIOS() && ' 아이폰은 설정 › 앱 › Safari에서 "모든 쿠키 차단"이 꺼져 있어야 해요.'}
      </p>
    );
  }
  if (isIOS() && isStandalone() && !storage.get<string | null>(LAST_LOGIN_ID_KEY, null)) {
    return (
      <p className="auth-notice" role="note">
        홈 화면 앱은 Safari와 로그인이 따로라서 처음 한 번은 여기서 다시 로그인해야 해요. 그다음부터는 유지돼요.
      </p>
    );
  }
  return null;
}

/** 배경: 흰 바탕, 캡슐 뒤에만 아주 옅은 빛 */
function AuthBackdrop() {
  return <div className="auth-backdrop" aria-hidden="true" />;
}

/** 떠다니는 닫힌 캡슐 + 로고 */
function Brand({ capsuleRef }: { capsuleRef?: RefObject<HTMLDivElement | null> }) {
  // 연출이 시작되면 이 캡슐은 숨기고, 같은 자리에서 연출 쪽 캡슐이 날아간다
  const phase = useIntroPhase();
  const flying = phase === 'playing' || phase === 'covered';
  return (
    <div className="auth-brand">
      <div className="auth-capsule" ref={capsuleRef} style={flying ? { visibility: 'hidden' } : undefined}>
        <div className="auth-capsule-shadow" />
        <ClosedCapsuleArt className="auth-capsule-art" />
      </div>
      <h1 className="auth-wordmark">
        <img src={wordmark} alt="MOIT" draggable={false} />
      </h1>
      <p className="auth-tagline">
        <span>Memory + 잇다</span>
      </p>
      <p className="auth-desc">그 자리에 가야 열리는 친구의 추억</p>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const [loginId, setLoginId] = useState(() => storage.get<string>(LAST_LOGIN_ID_KEY, ''));
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const capsuleRef = useRef<HTMLDivElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    holdForIntro(); // 성공해도 연출이 화면을 덮을 때까지 지도로 넘어가지 않게
    try {
      await login(loginId.trim(), password); // 이동은 App의 PublicOnly가 한다
      // 이 화면의 캡슐 자리에서 시작해 뚜껑이 열리고 지도가 펼쳐지는 연출 (App의 CapsuleOpenIntro)
      const art = capsuleRef.current?.querySelector('.capsule-art');
      playCapsuleOpen(art ? art.getBoundingClientRect() : null);
    } catch (err) {
      cancelIntro();
      setError(err instanceof ApiError && err.status === 401 ? '아이디 또는 비밀번호가 맞지 않아요' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page auth-page">
      <AuthBackdrop />
      <Brand capsuleRef={capsuleRef} />
      <PersistNotice />
      <form className="stack auth-card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="loginId">아이디</label>
          <input id="loginId" className="input" autoComplete="username" autoCapitalize="none" value={loginId} onChange={(e) => setLoginId(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">비밀번호</label>
          <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block auth-submit" disabled={busy || !loginId || !password}>
          {busy ? '로그인 중…' : '로그인'}
        </button>
      </form>
      <p className="muted auth-switch">
        처음이에요? <Link to="/signup">가입하기</Link>
      </p>
    </main>
  );
}

export function SignupPage() {
  const { signup } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const idOk = LOGIN_ID_RE.test(loginId);
  const pwOk = password.length >= 8 && password.length <= 64;
  const nickOk = nickname.trim().length >= 1 && nickname.trim().length <= 20;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signup(loginId, password, nickname.trim()); // 가입 직후 → 권한 안내 (PublicOnly)
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'DUPLICATE_LOGIN_ID' ? '이미 있는 아이디예요' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page auth-page">
      <AuthBackdrop />
      <Brand />
      <form className="stack auth-card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="loginId">아이디</label>
          <input id="loginId" className="input" autoComplete="username" autoCapitalize="none" value={loginId} onChange={(e) => setLoginId(e.target.value.toLowerCase())} required />
          <span className={loginId && !idOk ? 'error-text' : 'hint'}>영문 소문자·숫자·_ 4~20자. 친구가 이 아이디로 나를 찾아요</span>
        </div>
        <div className="field">
          <label htmlFor="password">비밀번호</label>
          <input id="password" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <span className={password && !pwOk ? 'error-text' : 'hint'}>8자 이상</span>
        </div>
        <div className="field">
          <label htmlFor="nickname">닉네임</label>
          <input id="nickname" className="input" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} required />
          <span className="hint">추억 카드에 표시돼요 (20자까지)</span>
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block auth-submit" disabled={busy || !idOk || !pwOk || !nickOk}>
          {busy ? '가입 중…' : '가입하기'}
        </button>
      </form>
      <p className="muted auth-switch">
        이미 계정이 있어요 <Link to="/login">로그인</Link>
      </p>
    </main>
  );
}
