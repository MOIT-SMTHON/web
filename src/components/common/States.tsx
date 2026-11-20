/** 화면별 빈 상태 · 로딩 · 에러 (디자인 단계에서 교체할 자리) */
import type { ReactNode } from 'react';

export const Loading = ({ label = '불러오는 중…' }: { label?: string }) => (
  <div className="state-box" role="status">
    {label}
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => <div className="state-box">{children}</div>;

export const ErrorState = ({ error, onRetry }: { error: Error; onRetry?(): void }) => (
  <div className="state-box" role="alert">
    <span className="error-text">{error.message}</span>
    {onRetry && (
      <button className="btn btn-sm" onClick={onRetry}>
        다시 시도
      </button>
    )}
  </div>
);
