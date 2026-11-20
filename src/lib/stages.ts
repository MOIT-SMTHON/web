/** 거리 단계 (서버 StageResolver와 같은 값). 판정은 서버가 기준이고, 프론트는 표시·안내용으로만 쓴다. */
export const DISCOVER_RADIUS_M = 400;
export const REVEAL_RADIUS_M = 200;
export const OPEN_RADIUS_M = 100;
export const MAX_ACCURACY_BONUS_M = 30;
/** 묻을 위치: 현재 위치에서 500m 안 */
export const BURY_PICK_RADIUS_M = 500;
/** GPS 오차가 이보다 크면 경고 */
export const POOR_ACCURACY_M = 50;

export const openRadius = (accuracy: number | null | undefined) =>
  OPEN_RADIUS_M + Math.min(Math.max(accuracy ?? 0, 0), MAX_ACCURACY_BONUS_M);

/** 데모 모드에서 쓰는 가상 정확도 */
export const DEMO_ACCURACY_M = 5;
