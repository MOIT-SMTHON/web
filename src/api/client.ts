import { env } from '../config/env';
import type { ErrorCode, ErrorData } from './types';

/** 서버 에러 형식 { code, message, data }를 그대로 담는 에러 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly data: ErrorData;
  constructor(status: number, code: ErrorCode, message: string, data: ErrorData = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

let getToken: TokenGetter = () => null;
let onUnauthorized: UnauthorizedHandler = () => {};

/** AuthProvider가 연결한다 (순환 의존 없이 토큰을 읽기 위해) */
export function configureApiClient(opts: { getToken: TokenGetter; onUnauthorized: UnauthorizedHandler }) {
  getToken = opts.getToken;
  onUnauthorized = opts.onUnauthorized;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; query?: Query; auth?: boolean; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = 'GET', body, query, auth = true, signal } = opts;
  const qs = query
    ? '?' +
      Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${env.apiBase}${path}${qs}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요');
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const json = text ? safeJson(text) : undefined;

  if (!res.ok) {
    const j = (json ?? {}) as { code?: ErrorCode; message?: string; data?: ErrorData };
    const err = new ApiError(res.status, j.code ?? 'UNKNOWN', j.message ?? `요청에 실패했어요 (${res.status})`, j.data ?? {});
    if (res.status === 401 && token) onUnauthorized();
    throw err;
  }
  return json as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** 서명 URL로 R2에 직접 PUT. 진행률을 위해 XHR 사용 */
export function uploadToSignedUrl(
  url: string,
  file: Blob,
  contentType: string,
  onProgress?: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', env.viaProxy ? toR2Proxy(url) : url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`업로드 실패 (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('업로드 중 연결이 끊겼어요'));
    xhr.onabort = () => reject(new DOMException('aborted', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(file);
  });
}

/** https://<host>/<path>?<q> → /r2-proxy/<host>/<path>?<q> (미리보기 전용) */
function toR2Proxy(url: string): string {
  const u = new URL(url);
  return `/r2-proxy/${u.host}${u.pathname}${u.search}`;
}
