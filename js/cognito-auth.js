import { APP_CONFIG, isCognitoConfigured } from './config.js?v=11';

const SESSION_KEY = 'guidesync_session_v1';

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

/**
 * Confirm Email Verification Code via Amazon Cognito
 */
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

/**
 * Resend Email Verification Code via Amazon Cognito
 */
export async function resendConfirmationCode(email) {
  if (!isCognitoConfigured()) {
    throw new Error('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
  }

  return callCognitoApi('ResendConfirmationCode', {
    ClientId: APP_CONFIG.cognito.clientId,
    Username: email.trim(),
  });
}

export async function signOut() {
  const session = getSession();
  clearSession();

  if (session?.accessToken && isCognitoConfigured()) {
    try {
      await Promise.race([
        callCognitoApi('GlobalSignOut', { AccessToken: session.accessToken }),
        new Promise((resolve) => setTimeout(resolve, 500)),
      ]);
    } catch {
      // ignore sign-out token errors
    }
  }

  window.location.replace('../authpage/index.html');
}
