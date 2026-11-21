/**
 * "추억을 묻은 날" 달력.
 *  - 내가 묻은 추억(GET /me/capsules)의 묻은 시각을 이 기기 시간대 날짜로 묶어, 그 날짜 아래에 금색 점 하나
 *  - 오늘은 검정 원 + 흰 숫자, 누른 날은 옅은 회색 원
 *  - 날짜를 누르면 그날 묻은 추억 목록을 달력 아래에 보여 준다
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { MyCapsuleItem } from '../../api/types';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { mediaSummary } from '../../lib/format';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'} />
    </svg>
  );
}

interface Props {
  capsules: MyCapsuleItem[] | undefined;
  loading: boolean;
  error: Error | null;
  onRetry(): void;
  /** 날짜를 눌렀을 때 (패널을 펼쳐 목록이 보이게) */
  onPickDay?(): void;
}

export function MemoryCalendar({ capsules, loading, error, onRetry, onPickDay }: Props) {
  const today = new Date();
  const todayKey = dayKey(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<string | null>(null);

  // 날짜별로 묶기 (같은 날 여러 개여도 점은 하나)
  const byDay = useMemo(() => {
    const m = new Map<string, MyCapsuleItem[]>();
    for (const c of capsules ?? []) {
      const d = new Date(c.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const k = dayKey(d);
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    for (const list of m.values()) list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return m;
  }, [capsules]);

  // 일요일부터 시작하는 칸 (앞쪽 빈칸 포함)
  const cells = useMemo(() => {
    const first = month.getDay();
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))] as (Date | null)[];
  }, [month]);

  const move = (delta: number) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
    setPicked(null);
  };

  const pickedList = picked ? byDay.get(picked) ?? [] : [];
  const pickedDate = picked ? new Date(`${picked}T00:00:00`) : null;

  return (
    <section className="mcal" aria-labelledby="mcal-title">
      <div className="mcal-head">
        <h2 id="mcal-title" className="mcal-title">추억을 묻은 날</h2>
        <span className="mcal-legend">
          <i aria-hidden="true" /> 추억을 남긴 날
        </span>
      </div>

      <div className="mcal-month">
        <strong aria-live="polite">
          {month.getFullYear()}년 {month.getMonth() + 1}월
        </strong>
        <div className="mcal-nav">
          <button className="mcal-nav-btn" onClick={() => move(-1)} aria-label="이전 달">
            <Chevron dir="left" />
          </button>
          <button className="mcal-nav-btn" onClick={() => move(1)} aria-label="다음 달">
            <Chevron dir="right" />
          </button>
        </div>
      </div>

      {error && (
        <p className="mcal-error">
          묻은 날을 불러오지 못했어요{' '}
          <button className="mcal-retry" onClick={onRetry}>
            다시 시도
          </button>
        </p>
      )}

      <div className="mcal-grid" role="grid" aria-busy={loading}>
        {WEEKDAYS.map((w) => (
          <span key={w} className="mcal-weekday" role="columnheader">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} aria-hidden="true" />;
          const k = dayKey(d);
          const count = byDay.get(k)?.length ?? 0;
          const isToday = k === todayKey;
          const isPicked = k === picked;
          return (
            <button
              key={k}
              role="gridcell"
              className={`mcal-day${isToday ? ' mcal-day--today' : ''}${isPicked ? ' mcal-day--picked' : ''}`}
              aria-selected={isPicked}
              aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일${count ? `, 추억 ${count}개` : ''}${isToday ? ', 오늘' : ''}`}
              onClick={() => {
                setPicked(isPicked ? null : k);
                if (!isPicked) onPickDay?.();
              }}
            >
              <span className="mcal-num">{d.getDate()}</span>
              <span className={`mcal-dot${count ? ' mcal-dot--on' : ''}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {pickedDate && (
        <div className="mcal-day-list">
          <p className="mcal-day-title">
            {pickedDate.getMonth() + 1}월 {pickedDate.getDate()}일에 묻은 추억
          </p>
          {pickedList.length === 0 ? (
            <p className="mcal-empty">이날 묻은 추억이 없어요</p>
          ) : (
            <ul className="mcal-items">
              {pickedList.map((c) => (
                <li key={c.id}>
                  <Link className="mcal-item" to={`/capsules/${c.id}`}>
                    {c.thumbnailUrl ? <img className="mcal-thumb" src={c.thumbnailUrl} alt="" /> : <CapsuleIcon state="opened" mine size={40} />}
                    <span className="mcal-item-text">
                      <strong>{c.placeName || '이름 없는 장소'}</strong>
                      <span>
                        {timeOf(c.createdAt)}
                        {(c.bodyPreview || mediaSummary(c)) && ` · ${c.bodyPreview || mediaSummary(c)}`}
                      </span>
                    </span>
                    <Chevron dir="right" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
