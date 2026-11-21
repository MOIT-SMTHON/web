/** 프로필 편집 시트: 사진·닉네임(ProfileEditor) + 소개 글 */
import { useState } from 'react';
import { meApi } from '../../api/endpoints';
import type { MeResponse } from '../../api/types';
import { ProfileEditor } from './ProfileEditor';

const BIO_MAX = 80;

export function EditProfileSheet({ me, onChange, onClose }: { me: MeResponse; onChange(m: MeResponse): void; onClose(): void }) {
  const [bio, setBio] = useState(me.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = bio.replace(/\s*\n\s*/g, ' ').trim(); // 한 줄 소개
  const changed = clean !== (me.bio ?? '');

  const saveBio = async () => {
    setBusy(true);
    setError(null);
    try {
      onChange(await meApi.update({ bio: clean }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="프로필 편집" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <strong>프로필 편집</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            닫기
          </button>
        </div>
        <ProfileEditor me={me} onChange={onChange} />
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void saveBio();
          }}
        >
          <label className="label" htmlFor="bio">
            소개 글
          </label>
          <textarea
            id="bio"
            className="input"
            rows={2}
            maxLength={BIO_MAX}
            placeholder="나를 한 줄로 소개해 주세요"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          <div className="row-between">
            <span className="hint">
              {clean.length}/{BIO_MAX}
            </span>
            <button className="btn btn-sm btn-primary" disabled={!changed || busy}>
              {busy ? '저장 중…' : clean ? '소개 글 저장' : '소개 글 지우기'}
            </button>
          </div>
          {error && <p className="error-text">{error}</p>}
        </form>
      </div>
    </div>
  );
}
