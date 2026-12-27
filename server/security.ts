import crypto from 'node:crypto';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check: (key: string, now?: number) => RateLimitResult;
  reset: () => void;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Bounded in-memory fixed-window rate limiter keyed by client IP and route bucket.
 * Automatically evicts expired or oldest buckets to prevent memory exhaustion.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys?: number;
}): RateLimiter {
  const { windowMs, maxRequests, maxTrackedKeys = 5000 } = options;
  const buckets = new Map<string, RateLimitBucket>();

  return {
    check(rawKey: string, now = Date.now()): RateLimitResult {
      const key = rawKey.trim() || 'unknown';
      const existing = buckets.get(key);

      if (!existing || existing.resetAt <= now) {
        if (buckets.size >= maxTrackedKeys) {
          for (const [k, entry] of buckets.entries()) {
            if (entry.resetAt <= now) buckets.delete(k);
          }
          while (buckets.size >= maxTrackedKeys) {
            const oldestKey = buckets.keys().next().value;
            if (!oldestKey) break;
            buckets.delete(oldestKey);
          }
        }
        const resetAt = now + windowMs;
        buckets.set(key, { count: 1, resetAt });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          retryAfterSeconds: Math.ceil(windowMs / 1000),
        };
      }

      if (existing.count >= maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - existing.count),
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    },
    reset() {
      buckets.clear();
    },
  };
}

const globalKeyStore = globalThis as typeof globalThis & {
  __lantennTokenCipherKey?: Buffer;
};

function getTokenCipherKey(): Buffer {
  const envSecret = process.env['SESSION_ENCRYPTION_KEY'];
  if (envSecret && envSecret.trim().length >= 16) {
    return crypto.createHash('sha256').update(envSecret.trim(), 'utf8').digest();
  }
  if (!globalKeyStore.__lantennTokenCipherKey) {
    globalKeyStore.__lantennTokenCipherKey = crypto.randomBytes(32);
  }
  return globalKeyStore.__lantennTokenCipherKey;
}

/**
 * Encrypts sensitive tokens at rest in server memory using AES-256-GCM
 * so raw OAuth bearer tokens are never stored in plaintext objects.
 */
export function encryptSecret(plaintext: string): string {
  const key = getTokenCipherKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${authTag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted token payload');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getTokenCipherKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

const ALLOWED_OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Authorization was cancelled before completion.',
  temporarily_unavailable: 'The provider is temporarily unavailable. Please try again shortly.',
  server_error: 'The provider encountered an error. Please try again.',
  invalid_scope: 'The requested permissions are not enabled for this integration.',
  invalid_state: 'Your sign-in session expired or could not be verified. Please try again.',
  token_exchange_failed: 'Could not complete sign-in with the provider. Please try again.',
};

/**
 * Maps untrusted upstream OAuth error parameters to a fixed allowlist of safe
 * user-facing messages so arbitrary query text is never reflected into HTML or postMessage.
 */
export function sanitizeOAuthError(rawError: string | undefined): string {
  if (!rawError) return ALLOWED_OAUTH_ERROR_MESSAGES['invalid_state'];
  const normalized = rawError.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(ALLOWED_OAUTH_ERROR_MESSAGES, normalized)) {
    return ALLOWED_OAUTH_ERROR_MESSAGES[normalized];
  }
  return 'Connection could not be completed. Please try again.';
}

export function isValidOAuthStateHex(value: string | undefined): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function isValidOAuthCode(value: string | undefined): value is string {
  if (typeof value !== 'string') return false;
  if (value.length < 4 || value.length > 2048) return false;
  // Reject ASCII control characters and whitespace
  return !/[\u0000-\u001f\u007f\s]/.test(value);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeJsonForScript(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function parseOriginSafely(rawUrl: string | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export interface SameOriginCheckInput {
  origin?: string;
  secFetchSite?: string;
  requestedWith?: string;
  forwardedHost?: string;
  host?: string;
  expectedOrigin: string | null;
  isProduction: boolean;
  requireOriginOrCustomHeader: boolean;
}

/**
 * Defense-in-depth CSRF & Origin validation for cookie-authenticated endpoints.
 * Safely compares Origin against APP_URL and reverse-proxy Host headers, blocks
 * cross-site Sec-Fetch-Site headers, and supports X-Requested-With verification.
 */
export function verifySameOriginRequest(input: SameOriginCheckInput): boolean {
  const secFetchSite = input.secFetchSite?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  const allowedHosts = new Set<string>();
  const rawForwarded = input.forwardedHost?.split(',')[0]?.trim().toLowerCase();
  if (rawForwarded) allowedHosts.add(rawForwarded);
  const rawHost = input.host?.trim().toLowerCase();
  if (rawHost) allowedHosts.add(rawHost);

  const normalizedOrigin = parseOriginSafely(input.origin);
  if (input.origin !== undefined) {
    if (!normalizedOrigin) return false;

    const originMatchesExpected =
      input.expectedOrigin !== null && normalizedOrigin === input.expectedOrigin;
    const originHost = new URL(normalizedOrigin).host.toLowerCase();
    const originMatchesHost = allowedHosts.has(originHost);
    const originIsLocalDev =
      !input.isProduction &&
      (normalizedOrigin === 'http://localhost:3000' || normalizedOrigin === 'http://127.0.0.1:3000');

    if (!originMatchesExpected && !originMatchesHost && !originIsLocalDev) {
      return false;
    }
    return true;
  }

  if (input.requireOriginOrCustomHeader) {
    return input.requestedWith?.trim().toLowerCase() === 'xmlhttprequest';
  }

  return true;
}

export function buildSecurityHeaders(options: {
  isSecure: boolean;
  isSensitiveApi: boolean;
  cspNonce?: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'X-DNS-Prefetch-Control': 'off',
  };

  if (options.isSecure) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  if (options.isSensitiveApi) {
    headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, private';
    headers['Pragma'] = 'no-cache';
    headers['Cross-Origin-Resource-Policy'] = 'same-origin';
  }

  if (options.cspNonce) {
    headers['Content-Security-Policy'] =
      `default-src 'none'; script-src 'nonce-${options.cspNonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  }

  return headers;
}
