/** 친구 묶음 관리: 이름 바꾸기, 친구 바꾸기, 지우기. 새 묶음은 묻기 화면의 친구 고르기에서도 만들 수 있다 */
import { useState } from 'react';
import { groupApi } from '../../api/endpoints';
import type { FriendGroup } from '../../api/types';
import { ErrorState, Loading } from '../../components/common/States';
import { useQuery } from '../../lib/useQuery';
import { FriendSelectSheet, chipSummary } from '../bury/VisibilityPicker';

export function FriendGroupsSection() {
  const groups = useQuery(() => groupApi.list(), []);
  const [editing, setEditing] = useState<FriendGroup | 'new' | null>(null);
  const [renameId, setRenameId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<FriendGroup[]>) => {
    setError(null);
    try {
      const list = await fn();
      groups.setData(() => list);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  return (
    <section className="stack">
      <div className="row-between">
        <h2 className="label">친구 묶음 {groups.data ? groups.data.length : ''}</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing('new')}>
          + 새 묶음
        </button>
      </div>
      <p className="hint">"대학 동기"처럼 저장해 두면 추억을 묻을 때 [일부 친구]에서 한 번에 고를 수 있어요.</p>
      {error && <p className="error-text">{error}</p>}
      {groups.loading && !groups.data ? (
        <Loading />
      ) : groups.error ? (
        <ErrorState error={groups.error} onRetry={groups.reload} />
      ) : (
        <ul className="list">
          {groups.data?.map((g) => (
            <li key={g.id} className="card stack">
              {renameId === g.id ? (
                <form
                  className="row"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (await run(() => groupApi.update(g.id, { name: name.trim(), memberIds: g.members.map((m) => m.id) }))) setRenameId(null);
                  }}
                >
                  <input className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} aria-label="묶음 이름" autoFocus />
                  <button className="btn btn-sm" disabled={!name.trim() || !g.members.length}>
                    저장
                  </button>
                </form>
              ) : (
                <div className="row-between">
                  <strong>{g.name}</strong>
                  <span className="hint">{g.members.length}명</span>
                </div>
              )}
              <span className="muted">{g.members.length ? chipSummary(g.members) : '친구가 끊겨 비어 있어요'}</span>
              <div className="row">
                <button className="btn btn-sm" onClick={() => { setRenameId(g.id); setName(g.name); }}>
                  이름
                </button>
                <button className="btn btn-sm" onClick={() => setEditing(g)}>
                  친구 바꾸기
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => confirm(`'${g.name}' 묶음을 지울까요?`) && void run(() => groupApi.remove(g.id))}>
                  지우기
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <FriendSelectSheet
          title={editing === 'new' ? '새 묶음에 넣을 친구' : `'${editing.name}' 친구`}
          allowSaveAsGroup={false}
          selected={editing === 'new' ? [] : editing.members}
          onClose={() => setEditing(null)}
          onDone={async (users) => {
            const ids = users.map((u) => u.id);
            if (editing === 'new') {
              const n = prompt('묶음 이름 (20자까지)')?.trim();
              if (!n) return;
              if (await run(() => groupApi.create({ name: n.slice(0, 20), memberIds: ids }))) setEditing(null);
            } else if (await run(() => groupApi.update(editing.id, { name: editing.name, memberIds: ids }))) setEditing(null);
          }}
        />
      )}
    </section>
  );
}
