import type { User } from '../../api/types';

export function Avatar({ user, size = 36 }: { user: Pick<User, 'nickname' | 'profileImageUrl'>; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (user.profileImageUrl) return <img className="avatar" style={style} src={user.profileImageUrl} alt="" />;
  return (
    <span className="avatar" style={style} aria-hidden>
      {user.nickname.trim().slice(0, 1) || '?'}
    </span>
  );
}
