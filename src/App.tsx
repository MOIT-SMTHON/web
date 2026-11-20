import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { LocationProvider } from './location/LocationProvider';
import { postToApp, subscribeAppMessages } from './native/bridge';
import { emitOpenCapsule } from './native/openCapsuleBus';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { PermissionsPage } from './features/permissions/PermissionsPage';
import { MapScreen } from './features/map/MapScreen';
import { BuryPage } from './features/bury/BuryPage';
import { CapsulePage } from './features/capsule/CapsulePage';
import { FriendsPage } from './features/friends/FriendsPage';
import { ProfilePage } from './features/profile/ProfilePage';

/** 앱(안드로이드 웹뷰) 메시지 연결: ready 알림, openCapsule → 지도에서 그 캡슐로 */
function AppBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    const off = subscribeAppMessages((msg) => {
      if (msg.type === 'openCapsule') {
        navigate('/');
        emitOpenCapsule(msg.capsuleId);
      }
    });
    postToApp({ type: 'ready' });
    return off;
  }, [navigate]);
  return null;
}

function RequireAuth() {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return (
    <LocationProvider>
      <Outlet />
    </LocationProvider>
  );
}

/** 로그인·가입 화면: 로그인되면 가입 직후엔 권한 안내로, 아니면 지도로 */
function PublicOnly() {
  const { token, justSignedUp } = useAuth();
  if (!token) return <Outlet />;
  return <Navigate to={justSignedUp ? '/permissions' : '/'} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppBridge />
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/" element={<MapScreen />} />
            <Route path="/permissions" element={<PermissionsPage />} />
            <Route path="/capsules/new" element={<BuryPage />} />
            <Route path="/capsules/:id" element={<CapsulePage />} />
            <Route path="/friends" element={<FriendsPage />} />
            <Route path="/me" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
