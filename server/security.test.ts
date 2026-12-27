import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSecurityHeaders,
  createRateLimiter,
  decryptSecret,
  encryptSecret,
  isValidOAuthCode,
  isValidOAuthStateHex,
  sanitizeOAuthError,
  verifySameOriginRequest,
} from './security.ts';
import {
  clearOAuthStoresForTest,
  consumeOAuthState,
  createOAuthState,
  disconnectProviderConnection,
  getExpectedOrigin,
  getPendingStateCountForTest,
  getProviderAccessToken,
  getProviderConnections,
  renderOAuthCallbackHtml,
  saveProviderConnection,
} from './oauthHelpers.ts';

test('rate limiter enforces window quota and resets after expiry', () => {
  const limiter = createRateLimiter({ windowMs: 1000, maxRequests: 3 });
  assert.equal(limiter.check('ip-1', 100).allowed, true);
  assert.equal(limiter.check('ip-1', 200).allowed, true);
  assert.equal(limiter.check('ip-1', 300).allowed, true);
  const blocked = limiter.check('ip-1', 400);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // Different IP is unaffected
  assert.equal(limiter.check('ip-2', 400).allowed, true);
  // Original IP recovers after window expires
  assert.equal(limiter.check('ip-1', 1200).allowed, true);
});

test('AES-256-GCM secret encryption round-trips cleanly and detects tampering', () => {
  const token = 'ya29.super-secret-oauth-token-12345';
  const encrypted = encryptSecret(token);
  assert.ok(!encrypted.includes(token));
  assert.equal(decryptSecret(encrypted), token);

  const tampered = encrypted.slice(0, -2) + (encrypted.endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => decryptSecret(tampered));
});

test('per-IP OAuth state cap prevents single-IP flood from evicting other users', () => {
  clearOAuthStoresForTest();
  const victim = createOAuthState('xero', '203.0.113.10');
  for (let i = 0; i < 25; i += 1) {
    createOAuthState('xero', '198.51.100.99');
  }
  // Victim state remains intact; attacker capped to 8 entries + 1 victim = 9 total
  assert.equal(getPendingStateCountForTest(), 9);
  assert.equal(consumeOAuthState('xero', victim.state, victim.nonce), true);
  // Single-use replay blocked
  assert.equal(consumeOAuthState('xero', victim.state, victim.nonce), false);
});

test('OAuth session rotates ID on new connection, encrypts tokens at rest, and deletes empty session on disconnect', () => {
  clearOAuthStoresForTest();
  const sid1 = saveProviderConnection(undefined, 'xero', 'xero-secret-token', 'accounting');
  const sid2 = saveProviderConnection(sid1, 'sage', 'sage-secret-token', 'full_access');

  assert.notEqual(sid1, sid2);
  // Old session ID is invalidated
  assert.deepEqual(getProviderConnections(sid1), {});
  assert.equal(getProviderAccessToken(sid1, 'xero'), null);

  // New rotated session preserves both connections and decrypts tokens accurately
  const connections = getProviderConnections(sid2);
  assert.equal(connections.xero?.connected, true);
  assert.equal(connections.sage?.connected, true);
  assert.equal(getProviderAccessToken(sid2, 'xero'), 'xero-secret-token');
  assert.equal(getProviderAccessToken(sid2, 'sage'), 'sage-secret-token');

  disconnectProviderConnection(sid2, 'xero');
  disconnectProviderConnection(sid2, 'sage');
  assert.deepEqual(getProviderConnections(sid2), {});
});

test('CSRF and origin validation blocks cross-site requests and safely handles malformed APP_URL', () => {
  const prevAppUrl = process.env['APP_URL'];
  try {
    process.env['APP_URL'] = 'MY_APP_URL';
    assert.equal(getExpectedOrigin(), 'http://localhost:3000');
  } finally {
    if (prevAppUrl === undefined) delete process.env['APP_URL'];
    else process.env['APP_URL'] = prevAppUrl;
  }

  // Blocks cross-site Origin
  assert.equal(
    verifySameOriginRequest({
      origin: 'https://evil.example.com',
      secFetchSite: 'cross-site',
      forwardedHost: 'app.lantenn.co.za',
      expectedOrigin: 'https://app.lantenn.co.za',
      isProduction: true,
      requireOriginOrCustomHeader: true,
    }),
    false
  );

  // Blocks missing Origin & missing X-Requested-With on state-changing routes
  assert.equal(
    verifySameOriginRequest({
      origin: undefined,
      secFetchSite: 'same-origin',
      forwardedHost: 'app.lantenn.co.za',
      expectedOrigin: 'https://app.lantenn.co.za',
      isProduction: true,
      requireOriginOrCustomHeader: true,
    }),
    false
  );

  // Allows matching Origin on reverse-proxy host
  assert.equal(
    verifySameOriginRequest({
      origin: 'https://app.lantenn.co.za',
      secFetchSite: 'same-origin',
      forwardedHost: 'app.lantenn.co.za',
      expectedOrigin: 'https://app.lantenn.co.za',
      isProduction: true,
      requireOriginOrCustomHeader: true,
    }),
    true
  );
});

test('OAuth callback input validation, error allowlisting, and nonce CSP prevent reflected XSS', () => {
  assert.equal(isValidOAuthStateHex('not-hex'), false);
  assert.equal(isValidOAuthStateHex('a'.repeat(64)), true);
  assert.equal(isValidOAuthCode('abc'), false);
  assert.equal(isValidOAuthCode('valid_code_12345'), true);
  assert.equal(isValidOAuthCode('bad\ncode'), false);

  const maliciousError = '<script>alert(1)</script> Click evil.com';
  assert.equal(
    sanitizeOAuthError(maliciousError),
    'Connection could not be completed. Please try again.'
  );
  assert.equal(
    sanitizeOAuthError('access_denied'),
    'Authorization was cancelled before completion.'
  );

  const html = renderOAuthCallbackHtml('xero', false, maliciousError, 'nonce123');
  assert.ok(html.includes('<script nonce="nonce123">'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('evil.com'));

  const headers = buildSecurityHeaders({
    isSecure: true,
    isSensitiveApi: true,
    cspNonce: 'nonce123',
  });
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.ok(headers['Cache-Control'].includes('no-store'));
  assert.ok(headers['Content-Security-Policy'].includes("script-src 'nonce-nonce123'"));
  assert.equal('X-Frame-Options' in headers, false);
});
