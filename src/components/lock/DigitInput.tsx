/** 숫자 N칸 입력 (날짜 6자리, 비밀번호 4자리). 휴대폰 숫자 키패드가 뜬다 */
import { useRef } from 'react';
import './lock.css';

interface Props {
  length: number;
  value: string;
  onChange(v: string): void;
  label: string;
  secret?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  /** 칸 아래 안내 (예: YYMMDD) */
  hint?: string;
}

export function DigitInput({ length, value, onChange, label, secret, autoFocus, disabled, hint }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="digit-input" onClick={() => ref.current?.focus()}>
      <div className="digit-boxes" aria-hidden>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={`digit-box${i === value.length ? ' digit-box--active' : ''}`}>
            {value[i] ? (secret ? '●' : value[i]) : ''}
          </span>
        ))}
      </div>
      <input
        ref={ref}
        className="digit-native"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={length}
        value={value}
        aria-label={label}
        autoFocus={autoFocus}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
      />
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
