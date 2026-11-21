/** QR·링크로 들어온 친구 추가 (/add/:loginId): 그 사람의 프로필로 보낸다 (프로필에 [팔로우]가 있다) */
import { Navigate, useParams } from 'react-router';

export function AddFriendPage() {
  const loginId = (useParams().loginId ?? '').toLowerCase();
  return <Navigate to={loginId ? `/u/${encodeURIComponent(loginId)}` : '/friends/add'} replace />;
}
