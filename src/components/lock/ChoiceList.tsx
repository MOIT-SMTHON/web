import './lock.css';

export function ChoiceList({ choices, value, onChange, disabled }: { choices: string[]; value: string; onChange(v: string): void; disabled?: boolean }) {
  return (
    <div className="choice-list" role="radiogroup">
      {choices.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} className="choice" disabled={disabled} onClick={() => onChange(c)}>
          {c}
        </button>
      ))}
    </div>
  );
}
