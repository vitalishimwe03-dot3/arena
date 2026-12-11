import crypto from 'node:crypto';
import { encrypt, decrypt, sign, safeEqualHex, getSecret } from './security.js';
import { ApiError } from './http.js';
import { parseCookies } from './auth.js';

/**
 * OAuth2/OIDC Provider configurations
 * Each provider has well-known endpoints for discovery
 */
export const OAUTH_PROVIDERS = {
  google: {
    name: 'Google',
    icon: 'google',
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    userInfoEndpoint: 'https://www.googleapis.com/oauth2/v3/userinfo',
    scopes: ['openid', 'email', 'profile'],
    pkce: true,
    responseType: 'code',
    userInfoMapping: {
      id: 'sub',
      email: 'email',
      name: 'name',
      picture: 'picture',
      emailVerified: 'email_verified',
    },
  },
  github: {
    name: 'GitHub',
    icon: 'github',
    authorizationEndpoint: 'https://github.com/login/oauth/authorize',
    tokenEndpoint: 'https://github.com/login/oauth/access_token',
    userInfoEndpoint: 'https://api.github.com/user',
    scopes: ['read:user', 'user:email'],
    pkce: true,
    responseType: 'code',
    userInfoMapping: {
      id: 'id',
      email: 'email',
      name: 'name',
      picture: 'avatar_url',
      emailVerified: 'verified',
    },
    // GitHub requires separate call for emails
    fetchEmails: true,
    emailsEndpoint: 'https://api.github.com/user/emails',
  },
  microsoft: {
    name: 'Microsoft',
    icon: 'microsoft',
    authorizationEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    userInfoEndpoint: 'https://graph.microsoft.com/v1.0/me',
    scopes: ['openid', 'email', 'profile', 'User.Read'],
    pkce: true,
    responseType: 'code',
    userInfoMapping: {
      id: 'id',
      email: 'mail',
      name: 'displayName',
      picture: null, // Requires separate call
      emailVerified: null,
    },
  },
  gitlab: {
    name: 'GitLab',
    icon: 'gitlab',
    authorizationEndpoint: 'https://gitlab.com/oauth/authorize',
    tokenEndpoint: 'https://gitlab.com/oauth/token',
    userInfoEndpoint: 'https://gitlab.com/api/v4/user',
    scopes: ['read_user', 'openid', 'email', 'profile'],
    pkce: true,
    responseType: 'code',
    userInfoMapping: {
      id: 'id',
      email: 'email',
      name: 'name',
      picture: 'avatar_url',
      emailVerified: 'email_confirmed',
    },
  },
};

/**
 * Generate a secure random state parameter for OAuth2
 */
export function generateState() {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Generate PKCE code verifier and challenge
 */
export function generatePKCE() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

/**
 * Build the authorization URL for a provider
 */
export function buildAuthorizationUrl(providerConfig, clientId, redirectUri, state, codeChallenge = null, extraParams = {}) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: providerConfig.responseType || 'code',
    scope: providerConfig.scopes.join(' '),
    state,
    ...extraParams,
  });

  if (providerConfig.pkce && codeChallenge) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }

  // Provider-specific extras
  if (providerConfig.name === 'Google') {
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
  }

  return `${providerConfig.authorizationEndpoint}?${params.toString()}`;
}

/**
 * Exchange authorization code for tokens
 */
export async function exchangeCodeForTokens(providerConfig, clientId, clientSecret, redirectUri, code, codeVerifier = null) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
  });

  if (codeVerifier) {
    body.set('code_verifier', codeVerifier);
  }

  const response = await fetch(providerConfig.tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new ApiError(400, `Token exchange failed: ${response.status} ${errorText}`, 'oauth_token_error');
  }

  return response.json();
}

/**
 * Fetch user info from provider
 */
export async function fetchUserInfo(providerConfig, accessToken) {
  const response = await fetch(providerConfig.userInfoEndpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new ApiError(400, `User info fetch failed: ${response.status} ${errorText}`, 'oauth_userinfo_error');
  }

  return response.json();
}

/**
 * Normalize user info from provider to common format
 */
export function normalizeUserInfo(providerConfig, rawUserInfo) {
  const mapping = providerConfig.userInfoMapping;
  const normalized = {};

  for (const [key, sourceKey] of Object.entries(mapping)) {
    if (sourceKey && rawUserInfo[sourceKey] !== undefined) {
      normalized[key] = rawUserInfo[sourceKey];
    }
  }

  // Handle GitHub emails separately
  if (providerConfig.fetchEmails && rawUserInfo.emails) {
    const primaryEmail = rawUserInfo.emails.find((e) => e.primary && e.verified);
    const anyVerified = rawUserInfo.emails.find((e) => e.verified);
    normalized.email = primaryEmail?.email || anyVerified?.email || rawUserInfo.email;
    normalized.emailVerified = Boolean(primaryEmail || anyVerified);
  }

  // Ensure required fields
  if (!normalized.id) throw new ApiError(400, 'Provider did not return a user ID', 'oauth_invalid_userinfo');
  if (!normalized.email) throw new ApiError(400, 'Provider did not return an email address', 'oauth_invalid_userinfo');

  normalized.email = normalized.email.toLowerCase();
  normalized.provider = Object.keys(OAUTH_PROVIDERS).find((k) => OAUTH_PROVIDERS[k] === providerConfig) || 'unknown';

  return normalized;
}

/**
 * Store OAuth provider configuration for a tenant
 * Encrypts client_secret
 */
export function storeProviderConfig(tenant, providerId, config) {
  const providers = tenant.oauthProviders || {};
  providers[providerId] = {
    ...config,
    clientSecret: config.clientSecret ? encrypt(config.clientSecret) : undefined,
    enabled: config.enabled !== false,
    createdAt: new Date().toISOString(),
  };
  return providers;
}

/**
 * Get decrypted provider configuration
 */
export function getProviderConfig(tenant, providerId) {
  const config = (tenant.oauthProviders || {})[providerId];
  if (!config || !config.enabled) return null;
  return {
    ...config,
    clientSecret: config.clientSecret ? decrypt(config.clientSecret) : undefined,
  };
}

/**
 * List configured OAuth providers for a tenant
 */
export function listTenantProviders(tenant) {
  const providers = tenant.oauthProviders || {};
  return Object.entries(providers)
    .filter(([, config]) => config.enabled)
    .map(([id, config]) => ({
      id,
      name: config.name || OAUTH_PROVIDERS[id]?.name || id,
      icon: config.icon || OAUTH_PROVIDERS[id]?.icon || id,
      enabled: config.enabled,
    }));
}

/**
 * Validate redirect URI against allowlist
 */
export function validateRedirectUri(configuredRedirectUris, redirectUri) {
  if (!configuredRedirectUris?.length) return false;
  try {
    const url = new URL(redirectUri);
    // Must match exactly or be a subpath of allowed URI
    return configuredRedirectUris.some((allowed) => {
      const allowedUrl = new URL(allowed);
      return url.origin === allowedUrl.origin && url.pathname.startsWith(allowedUrl.pathname);
    });
  } catch {
    return false;
  }
}

/**
 * Generate secure session cookie for OAuth state
 */
export function createOAuthStateCookie(res, state, codeVerifier = null, providerId = null) {
  const payload = JSON.stringify({ state, codeVerifier, providerId, createdAt: Date.now() });
  const signed = sign(payload);
  const cookieValue = `${Buffer.from(payload).toString('base64url')}.${signed}`;

  res.cookie('peaceai_oauth_state', cookieValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'false' ? false : 'auto',
    maxAge: 10 * 60 * 1000, // 10 minutes
    path: '/api/auth/oauth',
  });
}

/**
 * Parse and validate OAuth state cookie
 */
export function parseOAuthStateCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const cookie = cookies.peaceai_oauth_state;
  if (!cookie) return null;

  try {
    const [payload, signature] = cookie.split('.');
    if (!payload || !signature) return null;

    if (!safeEqualHex(signature, sign(payload))) return null;

    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());

    // Check age (10 minutes)
    if (Date.now() - data.createdAt > 10 * 60 * 1000) return null;

    return data;
  } catch {
    return null;
  }
}

/**
 * Clear OAuth state cookie
 */
export function clearOAuthStateCookie(res) {
  res.clearCookie('peaceai_oauth_state', { path: '/api/auth/oauth' });
}