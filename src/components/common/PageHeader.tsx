import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

export function PageHeader({ title, right, back = '/' }: { title: string; right?: ReactNode; back?: string | number }) {
  const navigate = useNavigate();
  return (
    <header className="page-header">
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => (typeof back === 'number' ? navigate(back) : navigate(back))}
        aria-label="뒤로"
      >
        ←
      </button>
      <h1>{title}</h1>
      {right}
    </header>
  );
}
