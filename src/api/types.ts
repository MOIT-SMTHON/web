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
  /** 소개 글 (80자, 없으면 null) */
  bio?: string | null;
  stats: {
    buriedCount: number;
    openedCount: number;
    openedByFriendsCount: number;
    /** 나를 팔로우한 사람 / 내가 팔로우한 사람 */
    followerCount: number;
    followingCount: number;
    /** 팔로워 목록을 마지막으로 본 뒤 새로 생긴 팔로워 (POST /follows/followers/seen 으로 0) */
    newFollowerCount: number;
  };
}

export interface FollowStatus extends User {
  iFollow: boolean;
  followsMe: boolean;
  friend: boolean;
}

/** 팔로워·팔로잉 목록의 한 사람 */
export interface FollowUser extends FollowStatus {
  /** 팔로워 목록: 상대가 나를, 팔로잉 목록: 내가 상대를 팔로우한 시각 */
  followedAt: string;
  /** 팔로워 목록에서만 의미 있음: 마지막으로 본 뒤 새로 생긴 팔로워 */
  isNew: boolean;
}

export interface FollowersResponse {
  followers: FollowUser[];
  newCount: number;
}

export interface FollowingResponse {
  following: FollowUser[];
  /** 아직 맞팔하지 않은 사람 수 */
  pendingCount: number;
}

/**
 * 계정 단위 알림 설정 (기기 푸시 구독과 별개, 기본 모두 켜짐).
 * "친구가 새 추억을 묻음" 알림은 없어졌다 (추억은 근처에서 갑자기 발견돼야 하므로). 서버 응답의 buried는 호환용 null
 */
export interface NotificationSettings {
  /** 누가 나를 팔로우함 */
  follow: boolean;
  /** 친구가 내 추억을 엶 */
  opened: boolean;
}

/** GET /users/{loginId}/profile */
export interface UserProfile extends FollowStatus {
  bio: string | null;
  /** 내 프로필일 때만 숫자. 다른 사람이면 null (누가 추억을 몇 개 묻었는지 미리 알 수 없게) */
  buriedCount: number | null;
  followerCount: number;
  followingCount: number;
  /** 나와 그 사람 모두와 친구인 사람 */
  mutualFriendCount: number;
  /** 그중 최대 3명 */
  mutualFriendsPreview: User[];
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
  /** 내 캡슐의 시간 잠금 (서버가 줄 때만) */
  openAt?: string | null;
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
  /** 시간 잠금: 이 시각부터 친구에게 보임 (서버가 줄 때만) */
  openAt?: string | null;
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
  /** 내 캡슐의 시간 잠금: 이 시각부터 친구에게 보임 (서버가 줄 때만) */
  openAt?: string | null;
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
