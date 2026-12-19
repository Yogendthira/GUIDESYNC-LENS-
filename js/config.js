/**
 * GuideSync Lens — Frontend Configuration
 * Amazon Cognito User Pool (Email & Password + Google OAuth2 PKCE).
 */
export const APP_CONFIG = {
  appName: 'GuideSync Lens',
  awsRegion: 'ap-southeast-2',

  cognito: {
    userPoolId: 'ap-southeast-2_D4vnEJrap',
    clientId: '3boaqsdc32vbtd634ag0rcss3t',
    domain: 'ap-southeast-2d4vnejrap.auth.ap-southeast-2.amazoncognito.com',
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
