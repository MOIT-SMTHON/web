/** 추억 카드: 장소명, 묻은 날짜, 묻은 사람 + 글, 사진 넘기기, 동영상·음성 플레이어 */
import { useState } from 'react';
import type { CapsuleContent } from '../../api/types';
import { Avatar } from '../../components/user/Avatar';
import { formatDate, hiddenUntilText } from '../../lib/format';

const VIS: Record<string, string> = { FRIENDS: '친구 전체 공개', SELECTED: '일부 친구 공개', PRIVATE: '나만 보기' };
const LOCK: Record<string, string> = { NONE: '잠금 없음', QUESTION: '질문 잠금', CUSTOM: '직접 쓴 질문', PIN: '비밀번호' };

export function MemoryCard({ c, isMine }: { c: CapsuleContent; isMine: boolean }) {
  const photos = c.media.filter((m) => m.mediaType === 'PHOTO').sort((a, b) => a.sortOrder - b.sortOrder);
  const video = c.media.find((m) => m.mediaType === 'VIDEO');
  const audio = c.media.find((m) => m.mediaType === 'AUDIO');
  const [idx, setIdx] = useState(0);

  return (
    <article className="memory-card">
      <header className="user-row">
        <Avatar user={c.owner} />
        <div className="grow">
          <strong>{c.placeName || '이름 없는 장소'}</strong>
          <span className="hint">
            {c.owner.nickname} · {formatDate(c.createdAt)}에 묻음
          </span>
        </div>
      </header>

      {photos.length > 0 && (
        <div className="photo-carousel">
          <div
            className="photo-track"
            onScroll={(e) => {
              const el = e.currentTarget;
              setIdx(Math.round(el.scrollLeft / el.clientWidth));
            }}
          >
            {photos.map((p, i) => (
              <img key={i} src={p.url} alt={`사진 ${i + 1}`} loading="lazy" />
            ))}
          </div>
          {photos.length > 1 && (
            <span className="photo-index">
              {idx + 1} / {photos.length}
            </span>
          )}
        </div>
      )}

      {c.body && <p className="memory-body">{c.body}</p>}

      {video && (
        <video className="memory-video" src={video.url} controls playsInline preload="metadata">
          <track kind="captions" />
        </video>
      )}
      {audio && (
        <div className="stack">
          <span className="label">🎙 음성</span>
          <audio src={audio.url} controls className="audio-full" preload="metadata" />
        </div>
      )}

      {isMine && hiddenUntilText(c.openAt) && <p className="chip self-start">⏳ {hiddenUntilText(c.openAt)}</p>}
      {isMine && c.visibility && (
        <p className="hint">
          {VIS[c.visibility]}
          {c.visibility === 'SELECTED' && c.viewers?.length ? ` (${c.viewers.map((v) => v.nickname).join(', ')})` : ''} · {LOCK[c.lockType ?? 'NONE']}
          {c.lockQuestion ? ` "${c.lockQuestion}"` : ''}
        </p>
      )}

      {isMine && (
        <section className="stack">
          <span className="label">이 추억을 연 친구 {c.opens?.length ?? 0}</span>
          {c.opens?.length ? (
            <ul className="list">
              {c.opens.map((o) => (
                <li key={o.user.id} className="user-row">
                  <Avatar user={o.user} size={28} />
                  <span className="grow">{o.user.nickname}</span>
                  <span className="hint">{formatDate(o.openedAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">아직 아무도 열지 않았어요</p>
          )}
        </section>
      )}
    </article>
  );
}
