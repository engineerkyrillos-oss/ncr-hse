import { Report } from './types';

const CACHE = 'ncr-cache-v1';

export function cacheReports(reports: Report[]) {
  try {
    localStorage.setItem(CACHE, JSON.stringify(reports));
  } catch {}
}

export function cachedReports(): Report[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || '[]');
  } catch {
    return [];
  }
}

export async function fetchReports(): Promise<{ reports: Report[]; online: boolean; error?: string }> {
  try {
    const r = await fetch('/api/reports', { cache: 'no-store' });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j?.error || 'request failed');
    const reports = (j.reports || []) as Report[];
    cacheReports(reports);
    return { reports, online: true };
  } catch (e: any) {
    return { reports: cachedReports(), online: false, error: String(e?.message || e) };
  }
}

export async function pushReports(reports: Report[], mode: 'upsert' | 'replace' = 'upsert') {
  const r = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reports, mode }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'save failed');
  return j;
}

export async function deleteReports(ids: number[]) {
  const r = await fetch('/api/reports?ids=' + ids.join(','), { method: 'DELETE' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'delete failed');
  return j;
}

export type AccountUser = { id: string; email: string; name: string; role: string; createdAt?: string };

export async function fetchUsers(): Promise<AccountUser[]> {
  const r = await fetch('/api/users', { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'request failed');
  return (j.users || []) as AccountUser[];
}

export async function createAccount(input: { name: string; email: string; password: string; role: string }) {
  const r = await fetch('/api/users', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'create failed');
  return j.user as AccountUser;
}

export async function patchAccount(id: string, patch: { password?: string; role?: string; name?: string }) {
  const r = await fetch(`/api/users/${id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'update failed');
  return j.user as AccountUser;
}

export async function deleteAccount(id: string) {
  const r = await fetch(`/api/users/${id}`, { method: 'DELETE' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j?.error || 'delete failed');
}
