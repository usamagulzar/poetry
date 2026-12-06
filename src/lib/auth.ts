/**
 * Auth helpers using Web Crypto API (works in both Edge runtime and Node.js 18+).
 * Session token format: `admin:{expiry_ms}.{hmac_hex}`
 */

export const COOKIE_NAME = 'admin_session';
export const MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error('Invalid hex string length');
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

async function getHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Creates a signed session token valid for MAX_AGE_SECONDS.
 */
export async function createSessionToken(secret: string): Promise<string> {
  const exp = Date.now() + MAX_AGE_SECONDS * 1000;
  const payload = `admin:${exp}`;
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(sig)}`;
}

/**
 * Verifies a session token's signature and expiry.
 * Returns true if the token is valid and not expired.
 */
export async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  try {
    const lastDot = token.lastIndexOf('.');
    if (lastDot === -1) return false;

    const payload = token.slice(0, lastDot);
    const sigHex = token.slice(lastDot + 1);

    // Check format: must start with "admin:"
    const colonIdx = payload.indexOf(':');
    if (colonIdx === -1 || payload.slice(0, colonIdx) !== 'admin') return false;

    // Check expiry
    const exp = parseInt(payload.slice(colonIdx + 1), 10);
    if (isNaN(exp) || Date.now() > exp) return false;

    // Verify HMAC signature
    const key = await getHmacKey(secret);
    const sigBytes = fromHex(sigHex);
    return crypto.subtle.verify('HMAC', key, sigBytes.buffer as ArrayBuffer, new TextEncoder().encode(payload));
  } catch {
    return false;
  }
}
