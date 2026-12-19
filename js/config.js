/**
 * GuideSync Lens — Frontend Configuration
 * Amazon Cognito User Pool (Email & Password Authentication).
 */
export const APP_CONFIG = {
  appName: 'GuideSync Lens',
  awsRegion: 'ap-southeast-2',

  cognito: {
    userPoolId: 'YOUR_USER_POOL_ID', // e.g. 'ap-southeast-2_AbCdEfGhI'
    clientId: 'YOUR_APP_CLIENT_ID',   // e.g. '4k8m2n9p0q1r2s3t4u5v6w7x8y'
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
