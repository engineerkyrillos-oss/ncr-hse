// Front-door password gate. The password lives only in the server environment
// (GATE_PASSWORD); the browser only ever holds an HMAC of it, so the value
// itself never reaches the client bundle.

export const GATE_COOKIE = 'ncr_gate';
const SALT = 'ncr-gate-v1';

function toHex(buf: ArrayBuffer) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmac(password: string, message: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(sig);
}

export async function gateToken(password: string) {
  return hmac(password, SALT);
}

export async function isValidGateToken(token: string | undefined | null, password: string | undefined) {
  if (!token || !password) return false;
  const expected = await gateToken(password);
  if (token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

export async function checkGatePassword(input: string, password: string) {
  // Compare digests of both sides so the comparison time does not depend on
  // how much of the password matched.
  const [a, b] = await Promise.all([gateToken(input), gateToken(password)]);
  let diff = 0;
  for (let i = 0; i < b.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
