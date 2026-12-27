import crypto from 'node:crypto';
import {
  decryptSecret,
  encryptSecret,
  escapeHtml,
  isValidOAuthStateHex,
  parseOriginSafely,
  sanitizeOAuthError,
  serializeJsonForScript,
  verifySameOriginRequest,
} from './security.ts';

export type OAuthProviderId = 'xero' | 'sage' | 'microsoft' | 'whatsapp';

export interface OAuthProviderConfig {
  id: OAuthProviderId;
  name: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  useBasicTokenAuth?: boolean;
  extraAuthorizeParams?: Record<string, string>;
}

export const OAUTH_PROVIDERS: Record<OAuthProviderId, OAuthProviderConfig> = {
  xero: {
    id: 'xero',
    name: 'Xero Accounting',
    authorizeUrl: 'https://login.xero.com/identity/connect/authorize',
    tokenUrl: 'https://identity.xero.com/connect/token',
    scope: 'openid profile email accounting.transactions accounting.contacts offline_access',
    clientIdEnv: 'XERO_CLIENT_ID',
    clientSecretEnv: 'XERO_CLIENT_SECRET',
    useBasicTokenAuth: true,
  },
  sage: {
    id: 'sage',
    name: 'Sage Accounting',
    authorizeUrl: 'https://www.sageone.com/oauth2/auth/central',
    tokenUrl: 'https://oauth.accounting.sage.com/token',
    scope: 'full_access',
    clientIdEnv: 'SAGE_CLIENT_ID',
    clientSecretEnv: 'SAGE_CLIENT_SECRET',
    extraAuthorizeParams: { filter: 'apiv3.1' },
  },
  microsoft: {
    id: 'microsoft',
    name: 'Microsoft 365',
    authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'openid profile email Mail.Send Mail.Read Calendars.ReadWrite offline_access',
    clientIdEnv: 'MICROSOFT_CLIENT_ID',
    clientSecretEnv: 'MICROSOFT_CLIENT_SECRET',
    extraAuthorizeParams: { response_mode: 'query' },
  },
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    authorizeUrl: 'https://www.facebook.com/v20.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v20.0/oauth/access_token',
    scope: 'whatsapp_business_management,whatsapp_business_messaging',
    clientIdEnv: 'WHATSAPP_CLIENT_ID',
    clientSecretEnv: 'WHATSAPP_CLIENT_SECRET',
  },
};

export function isOAuthProviderId(value: string): value is OAuthProviderId {
  return value === 'xero' || value === 'sage' || value === 'microsoft' || value === 'whatsapp';
}

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const MAX_PENDING_STATES_PER_IP = 8;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  provider: OAuthProviderId;
  nonceHash: string;
  clientIpHash: string;
  expiresAt: number;
}

interface ProviderConnection {
  encryptedAccessToken: string;
  connectedAt: string;
  scope: string;
}

interface SessionEntry {
  providers: Partial<Record<OAuthProviderId, ProviderConnection>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __lantennOauthStates?: Map<string, PendingStateEntry>;
  __lantennOauthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__lantennOauthStates ??= new Map());
const sessions = (globalStore.__lantennOauthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'];
  const validOrigin = parseOriginSafely(raw);
  if (validOrigin && raw) {
    return raw.trim().replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(): string | null {
  return parseOriginSafely(process.env['APP_URL']) ?? parseOriginSafely('http://localhost:3000');
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  options?: {
    secFetchSite?: string;
    requestedWith?: string;
    forwardedHost?: string;
    host?: string;
    requireOriginOrCustomHeader?: boolean;
  }
): boolean {
  return verifySameOriginRequest({
    origin: originHeader,
    secFetchSite: options?.secFetchSite,
    requestedWith: options?.requestedWith,
    forwardedHost: options?.forwardedHost,
    host: options?.host,
    expectedOrigin: getExpectedOrigin(),
    isProduction: process.env['NODE_ENV'] === 'production',
    requireOriginOrCustomHeader: options?.requireOriginOrCustomHeader ?? true,
  });
}

export function getRedirectUri(provider: OAuthProviderId): string {
  return `${getAppUrl()}/auth/callback/${provider}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  provider: OAuthProviderId,
  clientIp = 'unknown'
): { state: string; nonce: string } {
  const now = Date.now();
  const clientIpHash = sha256Hex(clientIp);

  // Evict expired states first
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }

  // Enforce per-IP pending state cap so a single client cannot evict other users' OAuth states
  const ipKeys: string[] = [];
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.clientIpHash === clientIpHash) {
      ipKeys.push(key);
    }
  }
  while (ipKeys.length >= MAX_PENDING_STATES_PER_IP) {
    const oldestIpKey = ipKeys.shift();
    if (oldestIpKey) pendingStates.delete(oldestIpKey);
  }

  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    clientIpHash,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  provider: OAuthProviderId,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!isValidOAuthStateHex(incomingState) || !isValidOAuthStateHex(cookieNonce)) {
    return false;
  }
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  // Single-use: remove immediately to prevent replay
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now() || entry.provider !== provider) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

/**
 * Rotates the session identifier on every new OAuth connection to prevent session fixation,
 * and encrypts the OAuth access token at rest in server memory via AES-256-GCM.
 */
export function saveProviderConnection(
  existingSessionId: string | undefined,
  provider: OAuthProviderId,
  accessToken: string,
  scope: string
): string {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  let existingProviders: Partial<Record<OAuthProviderId, ProviderConnection>> = {};
  if (existingSessionId && sessions.has(existingSessionId)) {
    const oldEntry = sessions.get(existingSessionId);
    if (oldEntry && oldEntry.expiresAt > now) {
      existingProviders = { ...oldEntry.providers };
    }
    sessions.delete(existingSessionId);
  }

  const rotatedSessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(rotatedSessionId, {
    providers: {
      ...existingProviders,
      [provider]: {
        encryptedAccessToken: encryptSecret(accessToken),
        connectedAt: new Date().toISOString(),
        scope,
      },
    },
    expiresAt: now + SESSION_TTL_MS,
  });
  return rotatedSessionId;
}

export function getProviderAccessToken(
  sessionId: string | undefined,
  provider: OAuthProviderId
): string | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  const connection = entry.providers[provider];
  if (!connection) return null;
  try {
    return decryptSecret(connection.encryptedAccessToken);
  } catch {
    return null;
  }
}

export function getProviderConnections(
  sessionId: string | undefined
): Partial<Record<OAuthProviderId, { connected: true; connectedAt: string }>> {
  if (!sessionId) return {};
  const entry = sessions.get(sessionId);
  if (!entry) return {};
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return {};
  }
  const summary: Partial<Record<OAuthProviderId, { connected: true; connectedAt: string }>> = {};
  for (const key of Object.keys(entry.providers) as OAuthProviderId[]) {
    if (!isOAuthProviderId(key)) continue;
    const val = entry.providers[key];
    if (val) {
      summary[key] = {
        connected: true,
        connectedAt: val.connectedAt,
      };
    }
  }
  return summary;
}

export function disconnectProviderConnection(
  sessionId: string | undefined,
  provider: OAuthProviderId
): void {
  if (!sessionId) return;
  const entry = sessions.get(sessionId);
  if (!entry) return;
  delete entry.providers[provider];
  if (Object.keys(entry.providers).length === 0) {
    sessions.delete(sessionId);
  }
}

export function clearOAuthStoresForTest(): void {
  pendingStates.clear();
  sessions.clear();
}

export function getPendingStateCountForTest(): number {
  return pendingStates.size;
}

export function renderOAuthCallbackHtml(
  provider: OAuthProviderId,
  success: boolean,
  errorCode?: string,
  cspNonce?: string
): string {
  const safeErrorMessage = success ? undefined : sanitizeOAuthError(errorCode);
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: safeErrorMessage,
      };
  const safeJson = serializeJsonForScript(payload);
  const statusText = success
    ? 'Connection successful. This window will close automatically.'
    : safeErrorMessage || 'Connection could not be completed. You can close this window and try again.';
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="referrer" content="no-referrer" />
    <title>Lantenn Integration Callback</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; color: #1D2533;">
    <script${nonceAttr}>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${escapeHtml(statusText)}</p>
  </body>
</html>`;
}
