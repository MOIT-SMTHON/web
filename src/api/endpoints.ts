/** API 목록 — 화면은 이 함수들만 부른다. */
import { api } from './client';
import type {
  CapsuleContent,
  CreateCapsuleRequest,
  FileSpec,
  FollowStatus,
  KnownCapsule,
  LockQuestion,
  MeResponse,
  MyCapsuleItem,
  NearbyResponse,
  OpenCapsuleRequest,
  OpenedCapsuleItem,
  PresignedUpload,
  TokenResponse,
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
  capsules: () => api<{ capsules: MyCapsuleItem[] }>('/me/capsules').then((r) => r.capsules),
  opened: () => api<{ capsules: OpenedCapsuleItem[] }>('/me/opened').then((r) => r.capsules),
};

export const friendsApi = {
  search: (loginId: string) => api<FollowStatus>('/users/search', { query: { loginId } }),
  follow: (userId: number) => api<FollowStatus>(`/follows/${userId}`, { method: 'POST' }),
  unfollow: (userId: number) => api<FollowStatus>(`/follows/${userId}`, { method: 'DELETE' }),
  list: () => api<{ friends: User[] }>('/friends').then((r) => r.friends),
};

export const lockApi = {
  questions: () => api<{ questions: LockQuestion[] }>('/lock-questions', { auth: false }).then((r) => r.questions),
};

export const uploadApi = {
  presign: (files: FileSpec[]) =>
    api<{ uploads: PresignedUpload[] }>('/uploads/presign', { method: 'POST', body: { files } }).then((r) => r.uploads),
};

export const capsuleApi = {
  create: (b: CreateCapsuleRequest) => api<{ id: number }>('/capsules', { method: 'POST', body: b }),
  nearby: (q: { lat: number; lng: number; accuracy?: number }, signal?: AbortSignal) =>
    api<NearbyResponse>('/capsules/nearby', { query: q, signal }),
  known: () => api<{ capsules: KnownCapsule[] }>('/capsules/known').then((r) => r.capsules),
  open: (id: number, b: OpenCapsuleRequest) =>
    api<CapsuleContent>(`/capsules/${id}/open`, { method: 'POST', body: b }),
  get: (id: number) => api<CapsuleContent>(`/capsules/${id}`),
};
