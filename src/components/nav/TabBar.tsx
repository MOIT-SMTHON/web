import { Link, useLocation } from 'react-router';
import { useNewFollowerCount } from '../../features/friends/useNewFollowerCount';
import './tab-bar.css';

/**
 * 화면 아래에 떠 있는 알약 모양 탭 바 (홈 / 추억 묻기 / 팔로우 / 내 정보)
 * 홈 = 지도 화면. 홈에서 홈 탭을 다시 누르면 하단 패널을 올리고 내린다 (MapScreen이 듣는다)
 */
export const HOME_TAB_REPRESS = 'moit:home-tab-repress';

const ICON = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function HomeIcon() {
  return (
    <svg {...ICON} aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg {...ICON} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
function PeopleIcon() {
  return (
    <svg {...ICON} aria-hidden="true">
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" />
      <path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.2 14.4c1.8.6 3 2.2 3.3 4.6" />
    </svg>
  );
}
function PersonIcon() {
  return (
    <svg {...ICON} aria-hidden="true">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" />
    </svg>
  );
}

const TABS = [
  { to: '/', label: '홈', Icon: HomeIcon, match: (p: string) => p === '/' },
  { to: '/capsules/new', label: '추억 묻기', Icon: PlusIcon, match: (p: string) => p.startsWith('/capsules/new') },
  { to: '/friends', label: '팔로우', Icon: PeopleIcon, match: (p: string) => p.startsWith('/friends') },
  { to: '/me', label: '내 정보', Icon: PersonIcon, match: (p: string) => p.startsWith('/me') },
];

export function TabBar() {
  const { pathname } = useLocation();
  // 새 팔로워가 있으면 '내 정보' 탭에 숫자 배지
  const newFollowers = useNewFollowerCount();
  return (
    <nav className="tab-bar" aria-label="주요 메뉴">
      {TABS.map(({ to, label, Icon, match }) => {
        const on = match(pathname);
        return (
          <Link
            key={to}
            to={to}
            className={`tab-bar-item${on ? ' tab-bar-item--on' : ''}`}
            aria-current={on ? 'page' : undefined}
            aria-label={to === '/me' && newFollowers ? `${label}, 새 팔로워 ${newFollowers}명` : undefined}
            onClick={(e) => {
              if (on && to === '/') {
                e.preventDefault();
                window.dispatchEvent(new Event(HOME_TAB_REPRESS));
              }
            }}
          >
            <Icon />
            <span>{label}</span>
            {to === '/me' && newFollowers > 0 && <span className="count-badge tab-bar-badge">{newFollowers > 99 ? '99+' : newFollowers}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
