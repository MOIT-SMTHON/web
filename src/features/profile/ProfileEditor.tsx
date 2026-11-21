/** 프로필 사진·닉네임 바꾸기 */
import { useRef, useState } from 'react';
import { uploadToSignedUrl } from '../../api/client';
import { meApi, uploadApi } from '../../api/endpoints';
import type { MeResponse } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { Avatar } from '../../components/user/Avatar';
import { LIMITS, baseMime, isAllowed, preparePhoto } from '../bury/media';

/** 프로필 사진은 작게 (긴 변 512px) */
const AVATAR_EDGE = 512;

export function ProfileEditor({ me, onChange }: { me: MeResponse; onChange(m: MeResponse): void }) {
  const { updateUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [nickname, setNickname] = useState(me.nickname);
  const [busy, setBusy] = useState<'photo' | 'name' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = (m: MeResponse) => {
    onChange(m);
    updateUser(m);
  };

  const pickPhoto = async (file: File) => {
    setError(null);
    if (!isAllowed('PHOTO', baseMime(file))) {
      setError('사진 파일만 쓸 수 있어요 (JPG, PNG, HEIC, WEBP)');
      return;
    }
    setBusy('photo');
    try {
      const { blob, mime } = await preparePhoto(file, AVATAR_EDGE);
      if (blob.size > LIMITS.PHOTO.bytes) throw new Error('사진이 너무 커요 (10MB까지)');
      const [u] = await uploadApi.presign([{ mediaType: 'PHOTO', mimeType: mime, sizeBytes: blob.size }], 'PROFILE');
      await uploadToSignedUrl(u.uploadUrl, blob, mime);
      apply(await meApi.update({ profileImageKey: u.objectKey }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = async () => {
    setBusy('photo');
    setError(null);
    try {
      apply(await meApi.update({ removeProfileImage: true }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const saveName = async () => {
    setBusy('name');
    setError(null);
    try {
      apply(await meApi.update({ nickname: nickname.trim() }));
      setEditingName(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack">
      <div className="user-row">
        <button type="button" className="avatar-btn" onClick={() => fileRef.current?.click()} disabled={busy === 'photo'} aria-label="프로필 사진 바꾸기">
          <Avatar user={me} size={56} />
          <span className="avatar-badge" aria-hidden>
            {busy === 'photo' ? '…' : '📷'}
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void pickPhoto(f);
          }}
        />
        <div className="grow">
          {editingName ? (
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void saveName();
              }}
            >
              <input className="input" value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} aria-label="닉네임" autoFocus />
              <button className="btn btn-sm" disabled={!nickname.trim() || busy === 'name'}>
                저장
              </button>
            </form>
          ) : (
            <>
              <strong>{me.nickname}</strong>
              <span className="hint">@{me.loginId}</span>
            </>
          )}
        </div>
        {!editingName && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setNickname(me.nickname); setEditingName(true); }}>
            닉네임 수정
          </button>
        )}
      </div>
      {me.profileImageUrl && (
        <button type="button" className="btn btn-ghost btn-sm self-start" disabled={busy === 'photo'} onClick={() => void removePhoto()}>
          프로필 사진 지우기
        </button>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
