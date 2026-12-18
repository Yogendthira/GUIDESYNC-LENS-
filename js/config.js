/**
 * GuideSync Lens — Frontend Configuration
 * Cognito Auth Gateway (powered by Firebase Auth SDK under the hood).
 * Paste your Firebase Web App config from Firebase Console -> Project Settings -> Your apps.
 */
export const APP_CONFIG = {
  appName: 'GuideSync Lens',
  awsRegion: 'us-east-1',

  cognito: {
    userPoolId: 'guidesync-lens',
    clientId: 'AIzaSyCO86GdAin4iNgGAPo44n386O5Sbb6k80g',
    authDomain: 'guidesync-lens.firebaseapp.com',
    appId: '1:1030701114193:web:a90b3057268d17df072970',
    messagingSenderId: '1030701114193',
    storageBucket: 'guidesync-lens.firebasestorage.app',
    measurementId: 'G-QPB73B4VX2',
  },

  transcribe: {
    provider: 'amazon-transcribe',
    languageCode: 'en-US',
    sampleRate: 16000,
    streamEndpoint: '',
  },

  api: {
    // Set to 'http://localhost:8000' when your backend server is running
    baseUrl: '',
    chatEndpoint: '/api/chat',
  },
};

export function isCognitoConfigured() {
  const { userPoolId, clientId, authDomain, appId } = APP_CONFIG.cognito;
  return (
    Boolean(userPoolId && clientId && authDomain && appId) &&
    !userPoolId.startsWith('YOUR_') &&
    !clientId.startsWith('YOUR_') &&
    !authDomain.startsWith('YOUR_') &&
    !appId.startsWith('YOUR_')
  );
}

export function isHostedUIConfigured() {
  return isCognitoConfigured();
}
