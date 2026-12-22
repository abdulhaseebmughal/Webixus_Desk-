import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';

const COOKIE_NAME = 'webixus_desk_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getPasscode(): string {
  return (process.env.DESK_PASSWORD ?? '').trim();
}

export function isAuthRequired(): boolean {
  return getPasscode().length > 0;
}

function getSigningKey(): string {
  const explicit = (process.env.DESK_AUTH_SECRET ?? '').trim();
  if (explicit) return explicit;
  return crypto
    .createHash('sha256')
    .update(`webixus-desk:${getPasscode()}:${process.env.MONGODB_URI ?? ''}`)
    .digest('hex');
}

function signToken(payload: string): string {
  return crypto.createHmac('sha256', getSigningKey()).update(payload).digest('hex');
}

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyPasscode(candidate: string): boolean {
  const expected = getPasscode();
  if (!expected) return true;
  return timingSafeEqualString(candidate, expected);
}

export function isAuthorized(req: IncomingMessage): boolean {
  if (!isAuthRequired()) return true;
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return false;
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = signToken(payload);
  if (!timingSafeEqualString(sig, expectedSig)) return false;

  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export function buildSessionCookie(req: IncomingMessage): string {
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = String(expiresAt);
  const token = `${payload}.${signToken(payload)}`;
  const isHttps = req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
