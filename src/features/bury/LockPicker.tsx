/** 잠금: 없음 / 질문(서버 목록) / 직접 쓴 질문 / 비밀번호 4자리 + 시간 잠금(선택) */
import { lockApi } from '../../api/endpoints';
import { LockAnswerInput } from '../../components/lock/LockAnswerInput';
import { useQuery } from '../../lib/useQuery';
import type { BuryForm, LockMode } from './useBuryForm';

const OPTIONS: { key: LockMode; label: string }[] = [
  { key: 'NONE', label: '잠금 없음' },
  { key: 'QUESTION', label: '질문' },
  { key: 'CUSTOM', label: '직접 질문' },
  { key: 'PIN', label: '비밀번호' },
];

function minDateTimeLocal() {
  const d = new Date(Date.now() + 60_000);
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function LockPicker({ f }: { f: BuryForm }) {
  const questions = useQuery(() => lockApi.questions(), [], { enabled: f.lockMode === 'QUESTION' });
  return (
    <section className="stack">
      <span className="label">잠금</span>
      <div className="segmented">
        {OPTIONS.map((o) => (
          <button key={o.key} type="button" aria-pressed={f.lockMode === o.key} onClick={() => {
            if (o.key !== f.lockMode) f.setAnswer('');
            f.setLockMode(o.key);
          }}>
            {o.label}
          </button>
        ))}
      </div>
      {f.lockMode === 'NONE' && <p className="hint">100m 안에 오면 바로 열 수 있어요</p>}
      {f.lockMode === 'QUESTION' && (
        <div className="stack">
          {questions.error && <p className="error-text">{questions.error.message}</p>}
          <select
            className="select"
            value={f.question?.id != null ? f.question.id : ''}
            onChange={(e) => {
              f.setQuestion(questions.data?.find((q) => q.id === Number(e.target.value)) ?? null);
              f.setAnswer('');
            }}
            aria-label="잠금 질문"
          >
            <option value="">질문을 골라 주세요</option>
            {questions.data?.map((q) => (
              <option key={q.id} value={q.id ?? ""}>
                {q.text}
              </option>
            ))}
          </select>
          {f.question && (
            <>
              <span className="hint">여는 사람이 같은 답을 넣어야 열려요</span>
              <LockAnswerInput kind={f.question} value={f.answer} onChange={f.setAnswer} />
            </>
          )}
        </div>
      )}
      {f.lockMode === 'CUSTOM' && (
        <div className="stack">
          <input
            className="input"
            value={f.customQuestion}
            onChange={(e) => f.setCustomQuestion(e.target.value)}
            maxLength={100}
            placeholder="예: 우리가 처음 같이 간 여행지는?"
            aria-label="직접 쓰는 질문"
          />
          <span className="hint">친구들만 알 만한 질문을 적어 주세요. 여는 사람이 같은 답을 넣어야 열려요</span>
          <LockAnswerInput kind={{ id: null, text: '직접 쓴 질문', answerType: 'TEXT' }} value={f.answer} onChange={f.setAnswer} />
        </div>
      )}
      {f.lockMode === 'PIN' && (
        <div className="stack">
          <span className="hint">친구들만 아는 숫자 4자리</span>
          <LockAnswerInput kind="PIN" value={f.pinCode} onChange={f.setPinCode} />
        </div>
      )}
      <details className="time-lock">
        <summary>시간 잠금 (선택)</summary>
        <div className="stack">
          <span className="hint">이 시각이 되기 전까지는 친구에게 보이지 않아요 (지도에도 안 나타나요). 시각이 지나면 저절로 나타나요</span>
          <div className="row">
            <input className="input" type="datetime-local" min={minDateTimeLocal()} value={f.openAt} onChange={(e) => f.setOpenAt(e.target.value)} aria-label="열리는 시간" />
            {f.openAt && (
              <button type="button" className="btn btn-sm" onClick={() => f.setOpenAt('')}>
                지우기
              </button>
            )}
          </div>
        </div>
      </details>
    </section>
  );
}
