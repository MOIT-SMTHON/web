import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import './auth.css';

const LOGIN_ID_RE = /^[a-z0-9_]{4,20}$/;

function Brand() {
  return (
    <div className="auth-brand">
      <h1>MOIT</h1>
      <p className="muted">MEMORY를 잇다 — 그 자리에 가야 열리는 친구의 추억</p>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(loginId.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? '아이디 또는 비밀번호가 맞지 않아요' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page auth-page">
      <Brand />
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="loginId">아이디</label>
          <input id="loginId" className="input" autoComplete="username" autoCapitalize="none" value={loginId} onChange={(e) => setLoginId(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">비밀번호</label>
          <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy || !loginId || !password}>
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
  const navigate = useNavigate();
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
      await signup(loginId, password, nickname.trim());
      navigate('/permissions', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'DUPLICATE_LOGIN_ID' ? '이미 있는 아이디예요' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page auth-page">
      <Brand />
      <form className="stack" onSubmit={submit}>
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
        <button className="btn btn-primary btn-block" disabled={busy || !idOk || !pwOk || !nickOk}>
          {busy ? '가입 중…' : '가입하기'}
        </button>
      </form>
      <p className="muted auth-switch">
        이미 계정이 있어요 <Link to="/login">로그인</Link>
      </p>
    </main>
  );
}
