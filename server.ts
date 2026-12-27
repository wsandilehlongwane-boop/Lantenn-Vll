import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  OAUTH_PROVIDERS,
  type OAuthProviderId,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  disconnectProviderConnection,
  getProviderConnections,
  getRedirectUri,
  isAllowedRequestOrigin,
  isOAuthProviderId,
  renderOAuthCallbackHtml,
  saveProviderConnection,
} from './server/oauthHelpers.ts';
import {
  buildSecurityHeaders,
  createRateLimiter,
  isValidOAuthCode,
  isValidOAuthStateHex,
} from './server/security.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
});

const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
});

function getClientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || 'unknown').trim();
}

function getOriginCheckOptions(req: Request, requireOriginOrCustomHeader: boolean) {
  return {
    secFetchSite: typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : undefined,
    requestedWith:
      typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined,
    forwardedHost:
      typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined,
    host: typeof req.headers['host'] === 'string' ? req.headers['host'] : undefined,
    requireOriginOrCustomHeader,
  };
}

// Global security headers middleware (preserving AI Studio preview iframe compatibility)
app.use((req, res, next) => {
  const isSensitiveApi = req.path.startsWith('/api/') || req.path.startsWith('/auth/');
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const headers = buildSecurityHeaders({ isSecure, isSensitiveApi });
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  next();
});

app.use(express.json({ limit: '16kb', strict: true }));
app.use(cookieParser());

function enforceRateLimit(
  limiter: ReturnType<typeof createRateLimiter>,
  bucketPrefix: string
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = limiter.check(`${bucketPrefix}:${getClientIp(req)}`);
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    next();
  };
}

app.use('/api', enforceRateLimit(apiRateLimiter, 'api'));
app.use('/auth', enforceRateLimit(authRateLimiter, 'auth'));

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/',
};

function getStateCookieOptions(provider: OAuthProviderId) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    partitioned: true,
    path: `/auth/callback/${provider}`,
  };
}

function sendOAuthCallback(
  res: Response,
  statusCode: number,
  provider: OAuthProviderId,
  success: boolean,
  errorCode?: string
): void {
  const cspNonce = crypto.randomBytes(16).toString('base64');
  const headers = buildSecurityHeaders({
    isSecure: true,
    isSensitiveApi: true,
    cspNonce,
  });
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  res
    .status(statusCode)
    .type('html')
    .send(renderOAuthCallbackHtml(provider, success, errorCode, cspNonce));
}

// 1. Live integration readiness & OAuth connection status
app.get('/api/integrations/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const activeConnections = getProviderConnections(sid);

  const providers = (Object.keys(OAUTH_PROVIDERS) as OAuthProviderId[]).reduce(
    (acc, id) => {
      const cfg = OAUTH_PROVIDERS[id];
      const configured = Boolean(
        process.env[cfg.clientIdEnv] && process.env[cfg.clientSecretEnv]
      );
      const active = activeConnections[id];
      acc[id] = {
        id,
        name: cfg.name,
        configured,
        connected: Boolean(active?.connected),
        connectedAt: active?.connectedAt ?? null,
        callbackUrl: getRedirectUri(id),
        requiredEnvVars: [cfg.clientIdEnv, cfg.clientSecretEnv],
      };
      return acc;
    },
    {} as Record<
      OAuthProviderId,
      {
        id: OAuthProviderId;
        name: string;
        configured: boolean;
        connected: boolean;
        connectedAt: string | null;
        callbackUrl: string;
        requiredEnvVars: string[];
      }
    >
  );

  res.json({ providers });
});

// 2. Generate OAuth authorization URL for a specific provider
app.get(
  '/api/integrations/:provider/url',
  enforceRateLimit(authRateLimiter, 'oauth-init'),
  (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, getOriginCheckOptions(req, false))) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const rawProvider = String(req.params['provider'] || '');
    if (!isOAuthProviderId(rawProvider)) {
      res.status(404).json({ error: 'Unknown integration provider.' });
      return;
    }

    const cfg = OAUTH_PROVIDERS[rawProvider];
    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];

    if (!clientId || !clientSecret) {
      res.json({
        configured: false,
        provider: rawProvider,
        callbackUrl: getRedirectUri(rawProvider),
        requiredEnvVars: [cfg.clientIdEnv, cfg.clientSecretEnv],
        message: `Add ${cfg.clientIdEnv} and ${cfg.clientSecretEnv} in Settings > Secrets to enable live ${cfg.name} OAuth.`,
      });
      return;
    }

    const { state, nonce } = createOAuthState(rawProvider, getClientIp(req));
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...getStateCookieOptions(rawProvider),
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri(rawProvider),
      response_type: 'code',
      scope: cfg.scope,
      state,
      ...(cfg.extraAuthorizeParams ?? {}),
    });

    res.json({
      configured: true,
      provider: rawProvider,
      url: `${cfg.authorizeUrl}?${params.toString()}`,
      callbackUrl: getRedirectUri(rawProvider),
    });
  }
);

// 3. OAuth callback handler for each provider (with and without trailing slash)
app.get(['/auth/callback/:provider', '/auth/callback/:provider/'], async (req, res) => {
  const rawProvider = String(req.params['provider'] || '');
  if (!isOAuthProviderId(rawProvider)) {
    res.status(404).json({ error: 'Unknown OAuth provider.' });
    return;
  }

  const cfg = OAUTH_PROVIDERS[rawProvider];
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, getStateCookieOptions(rawProvider));

  if (
    error ||
    !isValidOAuthCode(code) ||
    !isValidOAuthStateHex(state) ||
    !consumeOAuthState(rawProvider, state, stateNonce)
  ) {
    sendOAuthCallback(res, 400, rawProvider, false, error || 'invalid_state');
    return;
  }

  try {
    const clientId = process.env[cfg.clientIdEnv] || '';
    const clientSecret = process.env[cfg.clientSecretEnv] || '';
    if (!clientId || !clientSecret) {
      sendOAuthCallback(res, 503, rawProvider, false, 'temporarily_unavailable');
      return;
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    };
    const bodyParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: getRedirectUri(rawProvider),
    });

    if (cfg.useBasicTokenAuth) {
      headers['Authorization'] = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString(
        'base64'
      )}`;
    } else {
      bodyParams.set('client_id', clientId);
      bodyParams.set('client_secret', clientSecret);
    }

    const tokenResp = await fetch(cfg.tokenUrl, {
      method: 'POST',
      headers,
      body: bodyParams,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });

    const contentType = tokenResp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Unexpected token response content-type (status ${tokenResp.status})`);
    }

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
    };

    if (
      !tokenResp.ok ||
      typeof tokenData.access_token !== 'string' ||
      tokenData.access_token.trim().length === 0
    ) {
      throw new Error(`Token exchange rejected (status ${tokenResp.status})`);
    }

    const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const rotatedSessionId = saveProviderConnection(
      existingSid,
      rawProvider,
      tokenData.access_token,
      cfg.scope
    );

    res.cookie(SESSION_COOKIE_NAME, rotatedSessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    sendOAuthCallback(res, 200, rawProvider, true);
  } catch (err) {
    const safeReason = err instanceof Error ? err.name : 'UnknownError';
    console.error(`OAuth callback failed (${rawProvider}): ${safeReason}`);
    sendOAuthCallback(res, 500, rawProvider, false, 'token_exchange_failed');
  }
});

// 4. Disconnect an active OAuth provider (strict Origin + CSRF validation)
app.post(
  '/api/integrations/:provider/disconnect',
  enforceRateLimit(authRateLimiter, 'oauth-disconnect'),
  (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, getOriginCheckOptions(req, true))) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const rawProvider = String(req.params['provider'] || '');
    if (!isOAuthProviderId(rawProvider)) {
      res.status(404).json({ error: 'Unknown integration provider.' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    disconnectProviderConnection(sid, rawProvider);
    res.json({ ok: true, provider: rawProvider });
  }
);

// 5. Lightweight health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// 6. Explicit JSON 404 for unknown API routes (never fall through to SPA HTML)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// 7. Safe error handler: catches malformed JSON payloads and prevents stack-trace leaks
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const isSyntaxError =
    err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;
  if (isSyntaxError) {
    res.status(400).json({ error: 'Invalid JSON payload' });
    return;
  }
  const isPayloadTooLarge =
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large';
  if (isPayloadTooLarge) {
    res.status(413).json({ error: 'Request payload too large' });
    return;
  }
  console.error(`Unhandled server error on ${req.method} ${req.path}`);
  res.status(500).json({ error: 'Internal server error' });
});

function parseServerAddress(): { port: number; host: string } {
  let port = Number(process.env['PORT'] || 3000);
  let host = '0.0.0.0';

  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
    } else if (arg === '--host' && args[i + 1]) {
      host = args[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    }
  }

  return { port, host };
}

async function startServer() {
  const { port, host } = parseServerAddress();
  const httpServer = http.createServer(app);
  let viteClose: (() => Promise<void>) | null = null;

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env['DISABLE_HMR'] === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    viteClose = () => vite.close();
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.on('error', (err) => {
    console.error('Failed to bind Lantenn server:', err);
    process.exit(1);
  });

  httpServer.listen(port, host, () => {
    console.log(`Lantenn server listening on http://${host}:${port}`);
  });

  const shutdown = async () => {
    try {
      if (viteClose) await viteClose();
    } catch {
      // Ignore Vite close errors during shutdown
    }
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Lantenn server:', err);
  process.exit(1);
});
