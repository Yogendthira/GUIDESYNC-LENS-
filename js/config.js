/**
 * GuideSync Lens — Frontend Configuration
 * Amazon Cognito User Pool (Email & Password + Google OAuth2 PKCE).
 */
export const APP_CONFIG = {
  appName: 'GuideSync Lens',
  awsRegion: 'ap-southeast-2',

  cognito: {
    userPoolId: 'YOUR_USER_POOL_ID', // e.g. 'ap-southeast-2_AbCdEfGhI'
    clientId: 'YOUR_APP_CLIENT_ID',   // e.g. '4k8m2n9p0q1r2s3t4u5v6w7x8y'
    domain: 'YOUR_COGNITO_DOMAIN',    // e.g. 'guidesync-lens.auth.ap-southeast-2.amazoncognito.com'
    scopes: ['openid', 'email', 'profile'],
    get redirectUri() {
      return `${window.location.origin}/pages/authpage/index.html`;
    },
    get logoutUri() {
      return `${window.location.origin}/pages/authpage/index.html`;
    },
  },

  transcribe: {
    provider: 'amazon-transcribe',
    languageCode: 'en-US',
    sampleRate: 16000,
    streamEndpoint: '',
  },

  api: {
    baseUrl: '',
    chatEndpoint: '/api/chat',
  },
};

export function isCognitoConfigured() {
  const { userPoolId, clientId } = APP_CONFIG.cognito;
  return (
    Boolean(userPoolId && clientId) &&
    !userPoolId.startsWith('YOUR_') &&
    !clientId.startsWith('YOUR_')
  );
}

export function isHostedUIConfigured() {
  const { domain, clientId } = APP_CONFIG.cognito;
  return (
    Boolean(domain && clientId) &&
    !domain.startsWith('YOUR_') &&
    !clientId.startsWith('YOUR_')
  );
}
