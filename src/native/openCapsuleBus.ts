/** 앱 알림의 openCapsule 요청을 지도 화면에 전달 (지도 화면이 떠 있지 않으면 대기) */
type Handler = (id: number) => void;
const handlers = new Set<Handler>();
let pending: number | null = null;

export function emitOpenCapsule(id: number) {
  if (handlers.size) handlers.forEach((h) => h(id));
  else pending = id;
}

export function onOpenCapsuleRequest(h: Handler): () => void {
  handlers.add(h);
  if (pending != null) {
    const id = pending;
    pending = null;
    h(id);
  }
  return () => handlers.delete(h);
}
