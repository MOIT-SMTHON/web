/** 프로필 머리: 사진 + 숫자 칸(누르면 목록) + 이름·아이디·소개 글. 내 프로필과 다른 사람 프로필이 같이 쓴다 */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { User } from '../../api/types';
import { Avatar } from '../../components/user/Avatar';

export interface ProfileStat {
  label: string;
  value: number;
  /** 누르면 갈 곳 */
  to?: string;
  onClick?(): void;
  /** 숫자 옆 빨간 배지 (새 팔로워 등) */
  badge?: number;
}

export function ProfileHeader({ user, bio, stats, children }: { user: User; bio?: string | null; stats: ProfileStat[]; children?: ReactNode }) {
  return (
    <section className="profile-head">
      <div className="profile-top">
        <Avatar user={user} size={80} />
        <div className="profile-stats" style={{ gridTemplateColumns: `repeat(${stats.length}, 1fr)` }}>
          {stats.map((s) => {
            const body = (
              <>
                <strong>
                  {s.value}
                  {!!s.badge && <span className="count-badge" aria-label={`새로 ${s.badge}명`}>{s.badge > 99 ? '99+' : s.badge}</span>}
                </strong>
                <span>{s.label}</span>
              </>
            );
            return s.to ? (
              <Link key={s.label} className="profile-stat" to={s.to}>
                {body}
              </Link>
            ) : (
              <button key={s.label} type="button" className="profile-stat" onClick={s.onClick} disabled={!s.onClick}>
                {body}
              </button>
            );
          })}
        </div>
      </div>
      <div className="profile-name">
        <strong>{user.nickname}</strong>
        <span className="hint">@{user.loginId}</span>
        {bio && <p className="profile-bio">{bio}</p>}
      </div>
      {children}
    </section>
  );
}
