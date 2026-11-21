/** 묻은 뒤 24시간 안에만: 글·장소명·공개 범위 고치기 (위치·미디어·잠금은 그대로) */
import { useState } from 'react';
import { capsuleApi } from '../../api/endpoints';
import type { CapsuleContent, User, Visibility } from '../../api/types';
import { LIMITS } from '../bury/media';
import { FriendSelectSheet, chipSummary } from '../bury/VisibilityPicker';

const OPTIONS: { key: Visibility; label: string }[] = [
  { key: 'FRIENDS', label: '친구 전체' },
  { key: 'SELECTED', label: '일부 친구' },
  { key: 'PRIVATE', label: '나만' },
];

export function CapsuleEditForm({ c, onSaved, onCancel }: { c: CapsuleContent; onSaved(c: CapsuleContent): void; onCancel(): void }) {
  const [body, setBody] = useState(c.body ?? '');
  const [placeName, setPlaceName] = useState(c.placeName ?? '');
  const [visibility, setVisibility] = useState<Visibility>(c.visibility ?? 'FRIENDS');
  const [viewers, setViewers] = useState<User[]>(c.viewers ?? []);
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem =
    !body.trim() && c.media.length === 0
      ? '글이나 사진·동영상·음성 중 하나는 있어야 해요'
      : visibility === 'SELECTED' && viewers.length === 0
        ? '추억을 볼 친구를 한 명 이상 골라 주세요'
        : null;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      onSaved(
        await capsuleApi.update(c.id, {
          body: body.trim() || undefined,
          placeName: placeName.trim() || undefined,
          visibility,
          viewerIds: visibility === 'SELECTED' ? viewers.map((v) => v.id) : undefined,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card stack">
      <strong>추억 고치기</strong>
      <span className="hint">위치·사진·동영상·음성·잠금은 바꿀 수 없어요</span>
      <div className="field">
        <label htmlFor="edit-place">장소명</label>
        <input id="edit-place" className="input" maxLength={50} value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="이름 없는 장소" />
      </div>
      <div className="field">
        <label htmlFor="edit-body">글</label>
        <textarea id="edit-body" className="textarea" maxLength={LIMITS.BODY} value={body} onChange={(e) => setBody(e.target.value)} />
        <span className="hint">
          {body.length} / {LIMITS.BODY}
        </span>
      </div>
      <span className="label">누가 발견할 수 있나요</span>
      <div className="segmented">
        {OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={visibility === o.key}
            onClick={() => {
              setVisibility(o.key);
              if (o.key === 'SELECTED') setSheet(true);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
      {visibility === 'SELECTED' && (
        <button type="button" className="btn btn-sm" onClick={() => setSheet(true)}>
          {viewers.length ? `${chipSummary(viewers)} · 바꾸기` : '친구 고르기'}
        </button>
      )}
      {visibility !== c.visibility && <p className="hint">이미 연 친구는 공개 범위를 바꿔도 계속 볼 수 있어요</p>}
      {(problem || error) && <p className="error-text">{problem ?? error}</p>}
      <div className="row">
        <button type="button" className="btn grow" onClick={onCancel} disabled={saving}>
          취소
        </button>
        <button type="button" className="btn btn-primary grow" onClick={() => void save()} disabled={!!problem || saving}>
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>
      {sheet && <FriendSelectSheet selected={viewers} onDone={(v) => { setViewers(v); setSheet(false); }} onClose={() => setSheet(false)} />}
    </section>
  );
}
