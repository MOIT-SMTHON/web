/** 서버 DTO (server/src/.../dto 기준). 시간은 ISO 8601 문자열, 거리는 m. */

export interface User {
  id: number;
  loginId: string;
  nickname: string;
  profileImageUrl?: string | null;
}

export interface TokenResponse {
  accessToken: string;
  user: User;
}

export interface MeResponse extends User {
  stats: { buriedCount: number; openedCount: number; openedByFriendsCount: number };
}

export interface FollowStatus extends User {
  iFollow: boolean;
  followsMe: boolean;
  friend: boolean;
}

export type Stage = 'FOG' | 'REVEALED' | 'OPENABLE' | 'OPENED' | 'MINE';
export type Visibility = 'FRIENDS' | 'SELECTED' | 'PRIVATE';
/** CUSTOM = 묻는 사람이 직접 쓴 질문 (답은 자유 입력) */
export type LockType = 'NONE' | 'QUESTION' | 'PIN' | 'CUSTOM';
export type MediaType = 'PHOTO' | 'VIDEO' | 'AUDIO';
/** TEXT = 직접 쓴 질문의 자유 입력 답 (공백·대소문자 무시) */
export type AnswerType = 'DATE6' | 'CHOICE' | 'TEXT';

export interface LockQuestion {
  /** 직접 쓴 질문은 null */
  id: number | null;
  text: string;
  answerType: AnswerType;
  choices?: string[] | null;
}

export interface NearbyCapsule {
  id: number;
  stage: Stage;
  distance: number;
  /** FOG만: 어긋난 안개 원 중심 */
  fog?: { lat: number; lng: number; radius: number };
  /** FOG가 아닐 때만 */
  lat?: number;
  lng?: number;
  placeName?: string;
  owner?: User;
  createdAt?: string;
  /** OPENABLE일 때만 */
  lock?: { type: LockType; question?: LockQuestion };
  openAt?: string;
}

export interface NearbyResponse {
  capsules: NearbyCapsule[];
  nearestDistance: number | null;
}

export interface KnownCapsule {
  id: number;
  stage: 'MINE' | 'OPENED';
  lat: number;
  lng: number;
  placeName?: string;
  owner?: User;
  createdAt: string;
  openedAt?: string;
}

export interface MyCapsuleItem {
  id: number;
  placeName?: string;
  lat: number;
  lng: number;
  createdAt: string;
  visibility: Visibility;
  lockType: LockType;
  bodyPreview?: string;
  photoCount: number;
  videoCount: number;
  audioCount: number;
  thumbnailUrl?: string;
  openedCount: number;
}

export interface OpenedCapsuleItem {
  id: number;
  placeName?: string;
  lat: number;
  lng: number;
  createdAt: string;
  openedAt: string;
  owner: User;
  bodyPreview?: string;
  photoCount: number;
  videoCount: number;
  audioCount: number;
  thumbnailUrl?: string;
}

export interface CapsuleMedia {
  mediaType: MediaType;
  url: string;
  mimeType: string;
  durationSec?: number;
  sortOrder: number;
}

export interface CapsuleContent {
  id: number;
  placeName?: string;
  kakaoPlaceId?: string;
  lat: number;
  lng: number;
  createdAt: string;
  owner: User;
  body?: string;
  media: CapsuleMedia[];
  /** 아래는 내 캡슐일 때만 */
  visibility?: Visibility;
  lockType?: LockType;
  /** 연 친구 목록 */
  opens?: { user: User; openedAt: string }[];
  /** SELECTED일 때 공개한 친구 */
  viewers?: User[];
  /** 이 시각까지 고칠 수 있음 (묻은 뒤 24시간) */
  editableUntil?: string;
  /** 잠금 질문 문구 */
  lockQuestion?: string;
}

export interface UpdateCapsuleRequest {
  body?: string;
  placeName?: string;
  visibility: Visibility;
  viewerIds?: number[];
}

export interface FriendGroup {
  id: number;
  name: string;
  /** 지금도 친구인 사람만 */
  members: User[];
}

export interface FileSpec {
  mediaType: MediaType;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedUpload {
  objectKey: string;
  uploadUrl: string;
  expiresInSec: number;
}

export interface MediaItemInput extends FileSpec {
  objectKey: string;
  durationSec?: number;
  sortOrder: number;
}

export type BuryLocation =
  | { source: 'CURRENT' }
  | { source: 'PIN'; lat: number; lng: number }
  | { source: 'PLACE'; lat: number; lng: number; kakaoPlaceId: string };

export type LockInput =
  | { type: 'NONE' }
  | { type: 'QUESTION'; questionId: number; answer: string }
  | { type: 'PIN'; pin: string }
  | { type: 'CUSTOM'; customQuestion: string; answer: string };

export interface CreateCapsuleRequest {
  /** 내 현재 위치 (항상) */
  lat: number;
  lng: number;
  accuracy?: number;
  /** 묻을 위치. 현재 위치에서 500m 안 */
  location: BuryLocation;
  placeName?: string;
  body?: string;
  media: MediaItemInput[];
  visibility: Visibility;
  viewerIds?: number[];
  lock: LockInput;
  openAt?: string;
}

export interface OpenCapsuleRequest {
  lat: number;
  lng: number;
  accuracy?: number;
  answer?: string;
}

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'WRONG_ANSWER'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'DUPLICATE_LOGIN_ID'
  | 'TOO_FAR'
  | 'LOCKED_OUT'
  | 'NOT_YET'
  | 'NETWORK'
  | 'UNKNOWN';

export interface ErrorData {
  field?: string;
  remainingAttempts?: number;
  distance?: number;
  retryAfterSec?: number;
  openAt?: string;
  [k: string]: unknown;
}
