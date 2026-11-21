/** API 목록 — 화면은 이 함수들만 부른다. */
import { api } from './client';
import type {
  CapsuleContent,
  CreateCapsuleRequest,
  FileSpec,
  FollowStatus,
  FriendGroup,
  KnownCapsule,
  LockQuestion,
  MeResponse,
  MyCapsuleItem,
  NearbyResponse,
  OpenCapsuleRequest,
  OpenedCapsuleItem,
  PresignedUpload,
  TokenResponse,
  UpdateCapsuleRequest,
  User,
} from './types';

export const authApi = {
  signup: (b: { loginId: string; password: string; nickname: string }) =>
    api<TokenResponse>('/auth/signup', { method: 'POST', body: b, auth: false }),
  login: (b: { loginId: string; password: string }) =>
    api<TokenResponse>('/auth/login', { method: 'POST', body: b, auth: false }),
  /** 로그인 유지: 지금 토큰을 새 30일 토큰으로 */
  refresh: () => api<TokenResponse>('/auth/refresh', { method: 'POST' }),
};

export const meApi = {
  get: () => api<MeResponse>('/me'),
  /** 닉네임·프로필 사진 바꾸기 */
  update: (b: { nickname?: string; profileImageKey?: string; removeProfileImage?: boolean }) =>
    api<MeResponse>('/me', { method: 'PATCH', body: b }),
  capsules: () => api<{ capsules: MyCapsuleItem[] }>('/me/capsules').then((r) => r.capsules),
  opened: () => api<{ capsules: OpenedCapsuleItem[] }>('/me/opened').then((r) => r.capsules),
};

export const friendsApi = {
  search: (loginId: string) => api<FollowStatus>('/users/search', { query: { loginId } }),
  follow: (userId: number) => api<FollowStatus>(`/follows/${userId}`, { method: 'POST' }),
  unfollow: (userId: number) => api<FollowStatus>(`/follows/${userId}`, { method: 'DELETE' }),
  list: () => api<{ friends: User[] }>('/friends').then((r) => r.friends),
};

/** 자주 쓰는 친구 묶음. 바꾸는 요청도 전체 목록을 돌려준다 */
export const groupApi = {
  list: () => api<{ groups: FriendGroup[] }>('/friend-groups').then((r) => r.groups),
  create: (b: { name: string; memberIds: number[] }) =>
    api<{ groups: FriendGroup[] }>('/friend-groups', { method: 'POST', body: b }).then((r) => r.groups),
  update: (id: number, b: { name: string; memberIds: number[] }) =>
    api<{ groups: FriendGroup[] }>(`/friend-groups/${id}`, { method: 'PUT', body: b }).then((r) => r.groups),
  remove: (id: number) => api<{ groups: FriendGroup[] }>(`/friend-groups/${id}`, { method: 'DELETE' }).then((r) => r.groups),
};

/** 웹 푸시 구독 */
export const pushApi = {
  config: () => api<{ enabled: boolean; publicKey?: string }>('/push/config'),
  subscribe: (s: PushSubscriptionJSON) => api<void>('/push/subscriptions', { method: 'POST', body: s }),
  unsubscribe: (endpoint: string) => api<void>('/push/unsubscribe', { method: 'POST', body: { endpoint } }),
};

export const lockApi = {
  questions: () => api<{ questions: LockQuestion[] }>('/lock-questions', { auth: false }).then((r) => r.questions),
};

export const uploadApi = {
  presign: (files: FileSpec[], purpose: 'CAPSULE' | 'PROFILE' = 'CAPSULE') =>
    api<{ uploads: PresignedUpload[] }>('/uploads/presign', { method: 'POST', body: { files, purpose } }).then((r) => r.uploads),
};

export const capsuleApi = {
  create: (b: CreateCapsuleRequest) => api<{ id: number }>('/capsules', { method: 'POST', body: b }),
  nearby: (q: { lat: number; lng: number; accuracy?: number }, signal?: AbortSignal) =>
    api<NearbyResponse>('/capsules/nearby', { query: q, signal }),
  known: () => api<{ capsules: KnownCapsule[] }>('/capsules/known').then((r) => r.capsules),
  open: (id: number, b: OpenCapsuleRequest) =>
    api<CapsuleContent>(`/capsules/${id}/open`, { method: 'POST', body: b }),
  get: (id: number) => api<CapsuleContent>(`/capsules/${id}`),
  /** 묻은 뒤 24시간 안에만: 글·장소명·공개 범위 */
  update: (id: number, b: UpdateCapsuleRequest) => api<CapsuleContent>(`/capsules/${id}`, { method: 'PATCH', body: b }),
};
