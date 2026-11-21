/** 공개 범위: 친구 전체 / 일부 친구 / 나만. 일부 친구면 친구 선택 시트 */
import { useState } from 'react';
import { friendsApi, groupApi } from '../../api/endpoints';
import type { FriendGroup, User, Visibility } from '../../api/types';
import { Avatar } from '../../components/user/Avatar';
import { useQuery } from '../../lib/useQuery';
import type { BuryForm } from './useBuryForm';

const OPTIONS: { key: Visibility; label: string }[] = [
  { key: 'FRIENDS', label: '친구 전체' },
  { key: 'SELECTED', label: '일부 친구' },
  { key: 'PRIVATE', label: '나만' },
];

export function chipSummary(users: User[]): string {
  if (!users.length) return '';
  const names = users.slice(0, 2).map((u) => u.nickname).join(', ');
  return users.length > 2 ? `${names} 외 ${users.length - 2}명` : names;
}

export function VisibilityPicker({ f }: { f: BuryForm }) {
  const [sheet, setSheet] = useState(false);
  return (
    <section className="stack">
      <span className="label">누가 발견할 수 있나요</span>
      <div className="segmented">
        {OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={f.visibility === o.key}
            onClick={() => {
              f.setVisibility(o.key);
              if (o.key === 'SELECTED') setSheet(true);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
      {f.visibility === 'SELECTED' && (
        <button type="button" className="btn btn-sm" onClick={() => setSheet(true)}>
          {f.viewers.length ? `${chipSummary(f.viewers)} · 바꾸기` : '친구 고르기'}
        </button>
      )}
      {f.visibility === 'PRIVATE' && <p className="hint">미래의 나에게. 나만 발견할 수 있어요</p>}
      {sheet && <FriendSelectSheet selected={f.viewers} onDone={(v) => { f.setViewers(v); setSheet(false); }} onClose={() => setSheet(false)} />}
    </section>
  );
}

/** 일부 친구 고르기 시트 (묻기·수정 화면 공용). 위쪽 친구 묶음을 누르면 한 번에 고르고, 고른 친구를 묶음으로 저장할 수 있다 */
export function FriendSelectSheet({
  selected,
  onDone,
  onClose,
  title = '추억을 볼 친구',
  allowSaveAsGroup = true,
}: {
  selected: User[];
  onDone(v: User[]): void;
  onClose(): void;
  title?: string;
  allowSaveAsGroup?: boolean;
}) {
  const friends = useQuery(() => friendsApi.list(), []);
  const [picked, setPicked] = useState<Map<number, User>>(() => new Map(selected.map((u) => [u.id, u])));
  const [q, setQ] = useState('');
  const groups = useQuery(() => groupApi.list(), []);
  const [naming, setNaming] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupError, setGroupError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /** 묶음 전원이 이미 골라져 있으면 빼고, 아니면 모두 넣는다 */
  const toggleGroup = (g: FriendGroup) =>
    setPicked((cur) => {
      const n = new Map(cur);
      const all = g.members.length > 0 && g.members.every((u) => n.has(u.id));
      g.members.forEach((u) => (all ? n.delete(u.id) : n.set(u.id, u)));
      return n;
    });
  const saveGroup = async () => {
    setSaving(true);
    setGroupError(null);
    try {
      const list = await groupApi.create({ name: groupName.trim(), memberIds: [...picked.keys()] });
      groups.setData(() => list);
      setNaming(false);
      setGroupName('');
    } catch (e) {
      setGroupError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const toggle = (u: User) =>
    setPicked((cur) => {
      const n = new Map(cur);
      if (n.has(u.id)) n.delete(u.id);
      else n.set(u.id, u);
      return n;
    });
  const list = (friends.data ?? []).filter((u) => !q || u.nickname.includes(q) || u.loginId.includes(q.toLowerCase()));

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="친구 고르기" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <strong>{title}</strong>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <input className="input" placeholder="이름·아이디 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        {!!groups.data?.length && (
          <div className="group-chips" aria-label="친구 묶음">
            {groups.data.map((g) => {
              const on = g.members.length > 0 && g.members.every((u) => picked.has(u.id));
              return (
                <button key={g.id} type="button" className="chip chip-btn" aria-pressed={on} disabled={!g.members.length} onClick={() => toggleGroup(g)}>
                  {g.name} {g.members.length}
                </button>
              );
            })}
          </div>
        )}
        {picked.size > 0 && (
          <div className="row-between">
            <span className="chip">{chipSummary([...picked.values()])}</span>
            {allowSaveAsGroup && !naming && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNaming(true)}>
                묶음으로 저장
              </button>
            )}
          </div>
        )}
        {naming && picked.size > 0 && (
          <div className="row">
            <input className="input" placeholder="묶음 이름 (예: 대학 동기)" maxLength={20} value={groupName} onChange={(e) => setGroupName(e.target.value)} aria-label="묶음 이름" autoFocus />
            <button type="button" className="btn btn-sm" disabled={!groupName.trim() || saving} onClick={() => void saveGroup()}>
              저장
            </button>
          </div>
        )}
        {groupError && <p className="error-text">{groupError}</p>}
        {friends.loading && !friends.data && <p className="hint">불러오는 중…</p>}
        {friends.error && <p className="error-text">{friends.error.message}</p>}
        {friends.data && friends.data.length === 0 && <p className="hint">아직 친구가 없어요. 친구 화면에서 먼저 팔로우하세요</p>}
        <ul className="list">
          {list.map((u) => (
            <li key={u.id}>
              <label className="user-row">
                <input type="checkbox" checked={picked.has(u.id)} onChange={() => toggle(u)} />
                <Avatar user={u} size={32} />
                <span className="grow">
                  <strong>{u.nickname}</strong>
                  <span className="hint">@{u.loginId}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <button className="btn btn-primary btn-block" disabled={!picked.size} onClick={() => onDone([...picked.values()])}>
          {picked.size}명 선택
        </button>
      </div>
    </div>
  );
}
