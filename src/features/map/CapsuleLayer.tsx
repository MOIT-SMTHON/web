/**
 * 지도에 보일 캡슐 아이콘을 그린다 (어떤 캡슐을 보일지는 MapScreen이 정함).
 * 가까운 아이콘은 개수 묶음으로 표시하고, 묶음을 누르면 확대한다. 원은 TargetRings가 그린다.
 */
import { useMemo, useState } from 'react';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { toKakao, useKakaoMapInstance } from '../../components/map/KakaoMap';
import { MapOverlay, useMapEvent } from '../../components/map/MapShapes';
import type { MapCapsule } from './useMapCapsules';

const CLUSTER_PX = 44;
const Z: Record<string, number> = { fog: 2, opened: 3, locked: 4, openable: 6 };

interface Group {
  key: string;
  items: MapCapsule[];
}

export function CapsuleLayer({ capsules, selectedId, onSelect }: { capsules: MapCapsule[]; selectedId: number | null; onSelect(id: number): void }) {
  const map = useKakaoMapInstance();
  const [level, setLevel] = useState(() => map?.getLevel() ?? 4);
  useMapEvent('zoom_changed', () => map && setLevel(map.getLevel()));

  // 화면 픽셀 거리로 묶기 (확대 수준이 바뀔 때만 다시 계산; 팬은 상대 거리에 영향 없음)
  const groups = useMemo<Group[]>(() => {
    if (!map) return [];
    const proj = map.getProjection();
    const pts = capsules.map((c) => ({ c, p: proj.containerPointFromCoords(toKakao(c.anchor)) }));
    const out: { items: MapCapsule[]; x: number; y: number }[] = [];
    // 열 수 있는 캡슐은 묶지 않는다 (가장 중요한 정보)
    for (const { c, p } of pts) {
      if (c.state === 'openable') {
        out.push({ items: [c], x: p.x, y: p.y });
        continue;
      }
      const g = out.find((g) => g.items[0].state !== 'openable' && Math.hypot(g.x - p.x, g.y - p.y) < CLUSTER_PX);
      if (g) g.items.push(c);
      else out.push({ items: [c], x: p.x, y: p.y });
    }
    return out.map((g) => ({ key: g.items.map((i) => i.id).join('-'), items: g.items }));
  }, [capsules, map, level]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {groups.map((g) => {
        if (g.items.length === 1) {
          const c = g.items[0];
          return (
            <MapOverlay key={g.key} position={c.anchor} yAnchor={1} zIndex={(Z[c.state] ?? 1) + (c.id === selectedId ? 10 : 0)}>
              <CapsuleIcon
                state={c.state}
                mine={c.mine}
                ownerName={c.owner?.nickname}
                ownerImageUrl={c.owner?.profileImageUrl}
                size={c.id === selectedId ? 56 : 46}
                pin
                onClick={() => onSelect(c.id)}
              />
            </MapOverlay>
          );
        }
        // 묶음: 가장 진행된 상태의 아이콘 + 개수
        const top = [...g.items].sort((a, b) => (Z[b.state] ?? 0) - (Z[a.state] ?? 0))[0];
        const center = {
          lat: g.items.reduce((s, i) => s + i.anchor.lat, 0) / g.items.length,
          lng: g.items.reduce((s, i) => s + i.anchor.lng, 0) / g.items.length,
        };
        return (
          <MapOverlay key={g.key} position={center} yAnchor={1} zIndex={8}>
            <CapsuleIcon
              state={top.state}
              mine={top.mine}
              ownerName={top.owner?.nickname}
              count={g.items.length}
              size={46}
              pin
              title={`추억 ${g.items.length}개 묶음 — 눌러서 펼치기`}
              onClick={() => {
                if (!map) return;
                const lv = map.getLevel();
                if (lv > 1) map.setLevel(Math.max(1, lv - 2), { anchor: toKakao(center), animate: true });
                else onSelect(top.id);
              }}
            />
          </MapOverlay>
        );
      })}
    </>
  );
}
