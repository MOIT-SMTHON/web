import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation as useRouterLocation, useNavigate } from 'react-router';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { LocationProvider } from './location/LocationProvider';
import { postToApp, subscribeAppMessages } from './native/bridge';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { PermissionsPage } from './features/permissions/PermissionsPage';
import { MapScreen } from './features/map/MapScreen';
import { BuryPage } from './features/bury/BuryPage';
import { CapsulePage } from './features/capsule/CapsulePage';
import { FriendsPage } from './features/friends/FriendsPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { AddFriendPage } from './features/friends/AddFriendPage';
import { AddFriendSearchPage } from './features/friends/AddFriendSearchPage';
import { UserProfilePage } from './features/profile/UserProfilePage';
import { SettingsPage } from './features/profile/SettingsPage';
import { clearReturnToIfAt, peekReturnTo, rememberReturnTo } from './lib/returnTo';

/** 앱(안드로이드 웹뷰) 메시지 연결: ready 알림, openCapsule → 지도에서 그 캡슐로 */
function AppBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    const off = subscribeAppMessages((msg) => {
      // 알림을 눌러 앱이 열림 → 지도에서 그 캡슐로 (데이터가 올 때까지 MapScreen이 기다렸다 이동)
      if (msg.type === 'openCapsule') navigate(`/?focus=${msg.capsuleId}`);
    });
    postToApp({ type: 'ready' });
    return off;
  }, [navigate]);
  return null;
}

function RequireAuth() {
  const { token } = useAuth();
  const here = useRouterLocation();
  const path = here.pathname + here.search;
  useEffect(() => {
    if (token) clearReturnToIfAt(path);
  }, [token, path]);
  if (!token) {
    rememberReturnTo(path);
    return <Navigate to="/login" replace />;
  }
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
  // 가입 직후엔 권한 안내가 먼저 (돌아갈 주소는 권한 안내의 [지도로 가기]가 쓴다)
  return <Navigate to={justSignedUp ? '/permissions' : peekReturnTo()} replace />;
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
            <Route path="/friends/add" element={<AddFriendSearchPage />} />
            <Route path="/me" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/u/:loginId" element={<UserProfilePage />} />
            <Route path="/add/:loginId" element={<AddFriendPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
