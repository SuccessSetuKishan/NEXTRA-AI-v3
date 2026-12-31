import { getAccessToken, type AppUser } from './firebase';
import type { CustomAdminSessionInfo } from '../types';

export interface AdminAuthCtx {
  customAdminToken?: string | null;
  googleUser?: AppUser | null;
  user?: AppUser | null;
  customAdminSession?: CustomAdminSessionInfo | null;
}

export async function adminApiFetch(
  url: string,
  authCtx: AdminAuthCtx,
  init: RequestInit = {},
): Promise<Response> {
  let token = authCtx.customAdminToken || authCtx.customAdminSession?.token || '';
  const fbUser = authCtx.googleUser ?? authCtx.user ?? null;
  if (!token && fbUser) {
    token = (await getAccessToken(fbUser)) || '';
  }
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...init, headers });
}

export async function adminFetchJson<T = unknown>(
  url: string,
  authCtx: AdminAuthCtx,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const res = await adminApiFetch(url, authCtx, init);
    const data = await res.json().catch(() => undefined);
    if (!res.ok) {
      const errMsg =
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error?: unknown }).error || `Request failed (${res.status})`)
          : `Request failed (${res.status})`;
      return { ok: false, status: res.status, data: data as T | undefined, error: errMsg };
    }
    return { ok: true, status: res.status, data: data as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}
