import { Router } from 'express';
import crypto from 'node:crypto';
import { db, ensureGuestDefaults as seedGuestDefaults, find, filter, id, insert, logAudit, now, remove, update } from '../lib/store.js';
import { hashPassword, verifyPassword } from '../lib/security.js';
import { clearGuest, createSession, publicTenant, publicUser, requireAuth, SESSION_COOKIE } from '../lib/auth.js';
import { asyncHandler, fail, required } from '../lib/http.js';
import { DEFAULT_BRANDING, DEFAULT_THEME, sanitizeTheme, slugify } from '../lib/theme.js';
import { rateLimit } from '../lib/ratelimit.js';
import { consumePasswordReset, requestPasswordReset } from '../lib/reset.js';
import {
  OAUTH_PROVIDERS,
  buildAuthorizationUrl,
  exchangeCodeForTokens,
  fetchUserInfo,
  normalizeUserInfo,
  getProviderConfig,
  listTenantProviders,
  createOAuthStateCookie,
  parseOAuthStateCookie,
  clearOAuthStateCookie,
} from '../lib/oauth2.js';

export const authRouter = Router();

// Auth responses contain identity data and Set-Cookie headers; never cache them.
authRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Reset endpoints get their own tighter limits on top of the /api/auth limit.
const resetRequestLimiter = rateLimit({
  scope: 'password-reset-request',
  limit: 5,
  windowMs: 15 * 60 * 1000,
  keyFn: (req) => `${req.ip}:${String(req.body?.email || '').trim().toLowerCase()}`,
});
const resetConfirmLimiter = rateLimit({ scope: 'password-reset-confirm', limit: 10, windowMs: 15 * 60 * 1000 });

authRouter.post('/register', asyncHandler((req, res) => {
  const email = required(req.body?.email, 'email').toLowerCase();
  const password = required(req.body?.password, 'password');
  const name = required(req.body?.name, 'name');
  const tenantName = required(req.body?.tenantName, 'workspace name');
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address', 'validation_error');
  if (password.length < 8) fail(400, 'Password must be at least 8 characters', 'validation_error');
  if (find('users', (u) => u.email === email)) fail(409, 'An account with that email already exists', 'conflict');

  const isFirst = filter('users', () => true).length === 0;
  const guestWorkspace = find('tenants', (t) => t.id === db().meta.guestTenantId);
  const claimGuestWorkspace = isFirst && guestWorkspace && filter('users', (u) => u.tenantId === guestWorkspace.id).length === 0;
  const tenant = claimGuestWorkspace
    ? update('tenants', guestWorkspace.id, {
      name: tenantName,
      branding: { ...DEFAULT_BRANDING, appName: tenantName },
    })
    : insert('tenants', {
      id: id('ten_'),
      name: tenantName,
      slug: slugify(tenantName) + '-' + Math.random().toString(36).slice(2, 6),
      branding: { ...DEFAULT_BRANDING, appName: tenantName },
      createdAt: now(),
    });
  const user = {
    id: id('usr_'),
    tenantId: tenant.id,
    email,
    name,
    passwordHash: hashPassword(password),
    role: 'admin',
    isPlatformAdmin: isFirst,
    active: true,
    theme: { ...DEFAULT_THEME },
    createdAt: now(),
  };
  insert('users', user);
  seedGuestDefaults();
  clearGuest(req, res);
  createSession(res, user.id);
  logAudit(tenant.id, user.id, 'auth.register', { email });
  res.status(201).json({ user: publicUser(user), tenant });
}));

authRouter.post('/login', asyncHandler((req, res) => {
  const email = required(req.body?.email, 'email').toLowerCase();
  const password = required(req.body?.password, 'password');
  const user = find('users', (u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) fail(401, 'Invalid email or password', 'invalid_credentials');
  if (user.active === false) fail(403, 'This account has been disabled', 'account_disabled');
  const tenant = find('tenants', (t) => t.id === user.tenantId);
  if (!tenant) fail(401, 'Workspace unavailable', 'unauthorized');
  clearGuest(req, res);
  createSession(res, user.id);
  logAudit(tenant.id, user.id, 'auth.login', {});
  res.json({ user: publicUser(user), tenant: publicTenant(tenant) });
}));

// Always return the same response so callers cannot enumerate registered emails.
authRouter.post('/forgot-password', resetRequestLimiter, asyncHandler(async (req, res) => {
  const email = required(req.body?.email, 'email').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address', 'validation_error');
  try {
    await requestPasswordReset(email, req);
  } catch (error) {
    // Log the delivery failure for the operator, but keep the client response uniform.
    console.error('[PeaceAi] Password reset email could not be sent:', error.message);
  }
  res.json({ ok: true, message: 'If an account exists for that email, a reset link has been sent.' });
}));

authRouter.post('/reset-password', resetConfirmLimiter, asyncHandler((req, res) => {
  const token = required(req.body?.token, 'reset token');
  const password = required(req.body?.password, 'password');
  if (password.length < 8) fail(400, 'Password must be at least 8 characters', 'validation_error');
  if (!consumePasswordReset(token, password)) {
    fail(400, 'This reset link is invalid or has expired', 'invalid_or_expired_token');
  }
  res.json({ ok: true, message: 'Password updated. Please sign in.' });
}));

authRouter.post('/logout', requireAuth, asyncHandler((req, res) => {
  remove('sessions', (s) => s.token === req.session.token);
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
}));

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), tenant: publicTenant(req.tenant) });
});

authRouter.post('/change-password', requireAuth, asyncHandler((req, res) => {
  const current = required(req.body?.currentPassword, 'current password');
  const next = required(req.body?.newPassword, 'new password');
  if (!verifyPassword(current, req.user.passwordHash)) fail(400, 'Current password is incorrect', 'validation_error');
  if (next.length < 8) fail(400, 'New password must be at least 8 characters', 'validation_error');
  update('users', req.user.id, { passwordHash: hashPassword(next) });
  // Keep the current session signed in, but invalidate every other session
  // so a stolen cookie cannot survive a password change.
  remove('sessions', (s) => s.userId === req.user.id && s.token !== req.session.token);
  logAudit(req.tenant.id, req.user.id, 'auth.change_password', {});
  res.json({ ok: true });
}));

const applyTheme = (req, res) => {
  const theme = sanitizeTheme(req.body?.theme || {});
  const user = update('users', req.user.id, { theme });
  res.json({ user: publicUser(user) });
};

authRouter.put('/me/theme', requireAuth, applyTheme);

/* -------------------------------- OAuth2 -------------------------------- */

// GET /api/auth/oauth/providers - List configured OAuth providers for current tenant
authRouter.get('/oauth/providers', (req, res) => {
  const tenant = req.tenant || (req.user && find('tenants', (t) => t.id === req.user.tenantId));
  if (!tenant) return res.json({ providers: [] });
  const providers = listTenantProviders(tenant);
  res.json({ providers });
});

// GET /api/auth/oauth/:provider - Initiate OAuth flow
authRouter.get('/oauth/:provider', asyncHandler((req, res) => {
  const providerId = req.params.provider;
  const providerConfig = OAUTH_PROVIDERS[providerId];
  if (!providerConfig) fail(404, 'Unknown OAuth provider', 'unknown_provider');

  // Get tenant from session or from query param (for unauthenticated flow)
  let tenant = req.tenant;
  if (!tenant && req.query.tenant) {
    tenant = find('tenants', (t) => t.slug === req.query.tenant || t.id === req.query.tenant);
  }
  if (!tenant) fail(400, 'No workspace context', 'no_tenant');

  const config = getProviderConfig(tenant, providerId);
  if (!config) fail(400, 'This OAuth provider is not configured for this workspace', 'provider_not_configured');

  // Build redirect URI
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${baseUrl}/api/auth/oauth/${providerId}/callback`;

  // Validate redirect URI against configured allowlist
  if (config.redirectUris && !config.redirectUris.includes(redirectUri)) {
    fail(400, 'Invalid redirect URI', 'invalid_redirect_uri');
  }

  // Generate state and PKCE
  const state = crypto.randomBytes(32).toString('base64url');
  const { codeVerifier, codeChallenge } = (() => {
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    return { codeVerifier: verifier, codeChallenge: challenge };
  })();

  // Store state in cookie
  createOAuthStateCookie(res, state, codeVerifier, providerId);

  // Build authorization URL
  const authUrl = buildAuthorizationUrl(providerConfig, config.clientId, redirectUri, state, codeChallenge);

  res.json({ authUrl, provider: providerConfig.name });
}));

// GET /api/auth/oauth/:provider/callback - Handle OAuth callback
authRouter.get('/oauth/:provider/callback', asyncHandler(async (req, res) => {
  const providerId = req.params.provider;
  const providerConfig = OAUTH_PROVIDERS[providerId];
  if (!providerConfig) fail(404, 'Unknown OAuth provider', 'unknown_provider');

  // Parse state from cookie
  const stateData = parseOAuthStateCookie(req);
  if (!stateData || stateData.providerId !== providerId) {
    fail(400, 'Invalid or expired OAuth state', 'invalid_state');
  }

  const { state: expectedState, codeVerifier } = stateData;
  const { code, state: returnedState, error, error_description } = req.query;

  // Clear state cookie
  clearOAuthStateCookie(res);

  // Check for OAuth errors
  if (error) {
    fail(400, `OAuth error: ${error_description || error}`, 'oauth_error');
  }

  // Validate state
  if (!returnedState || returnedState !== expectedState) {
    fail(400, 'Invalid OAuth state parameter', 'invalid_state');
  }

  if (!code) {
    fail(400, 'Missing authorization code', 'missing_code');
  }

  // Get tenant
  let tenant = req.tenant;
  if (!tenant && req.query.tenant) {
    tenant = find('tenants', (t) => t.slug === req.query.tenant || t.id === req.query.tenant);
  }
  if (!tenant) fail(400, 'No workspace context', 'no_tenant');

  const config = getProviderConfig(tenant, providerId);
  if (!config) fail(400, 'This OAuth provider is not configured for this workspace', 'provider_not_configured');

  // Exchange code for tokens
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${baseUrl}/api/auth/oauth/${providerId}/callback`;

  const tokens = await exchangeCodeForTokens(providerConfig, config.clientId, config.clientSecret, redirectUri, code, codeVerifier);

  // Fetch user info
  const rawUserInfo = await fetchUserInfo(providerConfig, tokens.access_token);
  const userInfo = normalizeUserInfo(providerConfig, rawUserInfo);

  // Find or create user
  let user = find('users', (u) => u.email === userInfo.email && u.tenantId === tenant.id);

  if (user) {
    // Existing user - update OAuth info
    user = update('users', user.id, {
      oauthProvider: providerId,
      oauthId: userInfo.id,
      oauthPicture: userInfo.picture || user.oauthPicture,
      name: user.name || userInfo.name,
      emailVerified: userInfo.emailVerified !== false,
    });
    logAudit(tenant.id, user.id, 'auth.oauth_login', { provider: providerId });
  } else {
    // Check if email exists in another account (different tenant)
    const existingEmailUser = find('users', (u) => u.email === userInfo.email);
    if (existingEmailUser) {
      fail(409, 'An account with this email already exists. Please sign in with your password or contact support.', 'email_exists');
    }

    // Create new user
    user = insert('users', {
      id: id('usr_'),
      tenantId: tenant.id,
      email: userInfo.email,
      name: userInfo.name || userInfo.email.split('@')[0],
      passwordHash: '', // No password for OAuth-only accounts
      role: 'member',
      isPlatformAdmin: false,
      active: true,
      theme: { ...DEFAULT_THEME },
      oauthProvider: providerId,
      oauthId: userInfo.id,
      oauthPicture: userInfo.picture,
      emailVerified: userInfo.emailVerified !== false,
      createdAt: now(),
    });
    logAudit(tenant.id, user.id, 'auth.oauth_register', { provider: providerId });
  }

  // Create session
  clearGuest(req, res);
  createSession(res, user.id);

  // Redirect to frontend
  const frontendUrl = process.env.PEACEAI_PUBLIC_URL || baseUrl;
  res.redirect(`${frontendUrl}/#/app/chat`);
}));

export const meRouter = Router();
meRouter.put('/theme', requireAuth, applyTheme);