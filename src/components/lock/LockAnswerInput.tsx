/** 잠금 질문의 답 형식(DATE6 / CHOICE / TEXT)이나 PIN에 맞는 입력 */
import type { LockQuestion } from '../../api/types';
import { ChoiceList } from './ChoiceList';
import { DigitInput } from './DigitInput';

/** 직접 쓴 질문의 답 길이 (공백 빼고, 서버와 같게) */
export const TEXT_ANSWER_MAX = 30;

export function isAnswerComplete(kind: 'PIN' | LockQuestion, value: string): boolean {
  if (kind === 'PIN') return /^\d{4}$/.test(value);
  if (kind.answerType === 'DATE6') return /^\d{6}$/.test(value);
  if (kind.answerType === 'TEXT') {
    const n = value.replace(/\s+/g, '').length;
    return n >= 1 && n <= TEXT_ANSWER_MAX;
  }
  return !!value && (kind.choices ?? []).includes(value);
}

export function LockAnswerInput({ kind, value, onChange, autoFocus, disabled }: { kind: 'PIN' | LockQuestion; value: string; onChange(v: string): void; autoFocus?: boolean; disabled?: boolean }) {
  if (kind === 'PIN') return <DigitInput length={4} value={value} onChange={onChange} label="비밀번호 4자리" secret autoFocus={autoFocus} disabled={disabled} />;
  if (kind.answerType === 'DATE6')
    return <DigitInput length={6} value={value} onChange={onChange} label={`${kind.text} 날짜 6자리`} hint="날짜 6자리 (예: 010816)" autoFocus={autoFocus} disabled={disabled} />;
  if (kind.answerType === 'TEXT')
    return (
      <div className="stack">
        <input
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={60}
          placeholder="답 입력"
          aria-label={`${kind.text} 답`}
          autoFocus={autoFocus}
          disabled={disabled}
          autoCapitalize="none"
          autoComplete="off"
        />
        <span className="hint">띄어쓰기·대소문자는 상관없어요</span>
      </div>
    );
  return <ChoiceList choices={kind.choices ?? []} value={value} onChange={onChange} disabled={disabled} />;
}
