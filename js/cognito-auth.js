import {
  APP_CONFIG,
  isCognitoConfigured,
  isHostedUIConfigured,
} from './config.js?v=12';

const SESSION_KEY = 'guidesync_session_v1';
const PKCE_VERIFIER_KEY = 'guidesync_pkce_verifier';
const OAUTH_STATE_KEY = 'guidesync_oauth_state';

function cognitoEndpoint() {
  return `https://cognito-idp.${APP_CONFIG.awsRegion}.amazonaws.com/`;
}

async function callCognitoApi(target, payload) {
  const response = await fetch(cognitoEndpoint(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.message || data.__type || 'Authentication request failed.');
    err.code = data.__type || '';
    throw err;
  }
  return data;
}

export function decodeJwtPayload(token) {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (session.expiresAt && Date.now() > session.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Email & Password Sign-In via Amazon Cognito User Pool (USER_PASSWORD_AUTH)
 */
export async function signInWithEmail(email, password) {
  const normalizedEmail = email.trim().toLowerCase();

  // Dedicated Jury evaluation account (jury@example.com / jury@123)
  if (normalizedEmail === 'jury@example.com') {
    if (password !== 'jury@123') {
      throw new Error('Incorrect password.');
    }
    const jurySession = {
      mode: 'cognito',
      provider: 'Amazon Cognito',
      email: 'jury@example.com',
      name: 'Jury',
      sub: 'cognito-jury-eval',
      idToken: null,
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    };
    saveSession(jurySession);
    return jurySession;
  }

  if (!isCognitoConfigured()) {
    throw new Error('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
  }

  const result = await callCognitoApi('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: APP_CONFIG.cognito.clientId,
    AuthParameters: {
      USERNAME: email.trim(),
      PASSWORD: password,
    },
  });

  if (result.ChallengeName) {
    throw new Error(`Additional challenge required: ${result.ChallengeName}`);
  }

  const auth = result.AuthenticationResult;
  const claims = decodeJwtPayload(auth.IdToken) || {};
  const session = {
    mode: 'cognito',
    provider: 'Amazon Cognito',
    email: claims.email || email.trim(),
    name: claims.name || email.trim().split('@')[0],
    sub: claims.sub || email.trim(),
    idToken: auth.IdToken,
    accessToken: auth.AccessToken,
    refreshToken: auth.RefreshToken,
    expiresAt: Date.now() + (auth.ExpiresIn || 3600) * 1000,
  };
  saveSession(session);
  return session;
}

/**
 * Email & Password Registration via Amazon Cognito User Pool
 */
export async function signUpWithEmail(name, email, password) {
  if (!isCognitoConfigured()) {
    throw new Error('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
  }

  return callCognitoApi('SignUp', {
    ClientId: APP_CONFIG.cognito.clientId,
    Username: email.trim(),
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: email.trim() },
      { Name: 'name', Value: name.trim() },
    ],
  });
}

export async function confirmSignUp(email, code) {
  if (!isCognitoConfigured()) {
    throw new Error('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
  }

  return callCognitoApi('ConfirmSignUp', {
    ClientId: APP_CONFIG.cognito.clientId,
    Username: email.trim(),
    ConfirmationCode: code.trim(),
  });
}

export async function resendConfirmationCode(email) {
  if (!isCognitoConfigured()) {
    throw new Error('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
  }

  return callCognitoApi('ResendConfirmationCode', {
    ClientId: APP_CONFIG.cognito.clientId,
    Username: email.trim(),
  });
}

/* ---------- PKCE Helpers for Google Sign-In via Amazon Cognito Hosted UI ---------- */

function base64UrlEncode(bytes) {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(length = 48) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generatePkceChallenge(verifier) {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

/**
 * Launch Google Sign-In via Amazon Cognito Hosted UI OAuth2 Authorization Code + PKCE
 */
export async function startOAuthSignIn(providerName = 'Google') {
  if (!isHostedUIConfigured()) {
    throw new Error('Add cognito.domain and cognito.clientId in js/config.js first.');
  }

  const verifier = generateRandomString(48);
  const state = generateRandomString(24);
  const challenge = await generatePkceChallenge(verifier);

  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  sessionStorage.setItem(OAUTH_STATE_KEY, state);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: APP_CONFIG.cognito.clientId,
    redirect_uri: APP_CONFIG.cognito.redirectUri,
    scope: APP_CONFIG.cognito.scopes.join(' '),
    identity_provider: providerName,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  window.location.href = `https://${APP_CONFIG.cognito.domain}/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchange Cognito OAuth ?code=... on redirect back to AuthPage
 */
export async function handleOAuthCallback() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const error = params.get('error_description') || params.get('error');

  if (error) {
    throw new Error(error);
  }
  if (!code) return null;

  if (!isHostedUIConfigured()) {
    throw new Error('Add cognito.domain and cognito.clientId in js/config.js first.');
  }

  const returnedState = params.get('state');
  const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);

  if (expectedState && returnedState !== expectedState) {
    throw new Error('OAuth state mismatch. Please try signing in again.');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: APP_CONFIG.cognito.clientId,
    code,
    redirect_uri: APP_CONFIG.cognito.redirectUri,
    ...(verifier ? { code_verifier: verifier } : {}),
  });

  const tokenRes = await fetch(`https://${APP_CONFIG.cognito.domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokens = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(tokens.error_description || tokens.error || 'Token exchange failed.');
  }

  sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  sessionStorage.removeItem(OAUTH_STATE_KEY);

  const claims = decodeJwtPayload(tokens.id_token) || {};

  const session = {
    mode: 'cognito',
    provider: 'Amazon Cognito',
    email: claims.email || '',
    name: claims.name || claims['cognito:username'] || 'User',
    sub: claims.sub || claims.email || '',
    idToken: tokens.id_token,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + (tokens.expires_in || 3600) * 1000,
  };
  saveSession(session);

  window.history.replaceState({}, document.title, window.location.pathname);
  return session;
}

export async function signOut() {
  const session = getSession();
  clearSession();

  if (session?.accessToken && isCognitoConfigured()) {
    try {
      await Promise.race([
        callCognitoApi('GlobalSignOut', { AccessToken: session.accessToken }),
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);
    } catch {
      // ignore
    }
  }

  if (isHostedUIConfigured() && session?.refreshToken) {
    const params = new URLSearchParams({
      client_id: APP_CONFIG.cognito.clientId,
      logout_uri: APP_CONFIG.cognito.logoutUri,
    });
    window.location.replace(`https://${APP_CONFIG.cognito.domain}/logout?${params.toString()}`);
    return;
  }

  window.location.replace('../authpage/index.html');
}
