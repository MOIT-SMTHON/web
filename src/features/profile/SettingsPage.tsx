/** 설정 (/settings): 이 기기 알림, 알림 받을 일, 데모 모드, 권한 안내, 로그아웃 */
import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { useLocation } from '../../location/LocationProvider';
import { PushToggle } from './PushToggle';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import './profile.css';

export function SettingsPage() {
  const { logout } = useAuth();
  const loc = useLocation();
  return (
    <main className="page">
      <PageHeader title="설정" back="/me" />
      <section className="card">
        <PushToggle />
        <NotificationSettingsSection />
      </section>
      {loc.demo.allowed && (
        <section className="card">
          <div className="row-between">
            <div className="stack" style={{ gap: 0 }}>
              <strong>테스트·데모 모드</strong>
              <span className="hint">지도를 길게 눌러 가상 위치로 이동해요 (걷지 않고 400→200→100m 확인)</span>
            </div>
            <button className="btn btn-sm" aria-pressed={loc.demo.enabled} onClick={() => loc.demo.setEnabled(!loc.demo.enabled)}>
              {loc.demo.enabled ? '끄기' : '켜기'}
            </button>
          </div>
        </section>
      )}
      <Link className="btn btn-block" to="/permissions">
        권한 안내 다시 보기
      </Link>
      <button className="btn btn-danger btn-block" onClick={() => void logout()}>
        로그아웃
      </button>
    </main>
  );
}
