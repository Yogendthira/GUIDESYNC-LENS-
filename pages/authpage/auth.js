import { isCognitoConfigured, isHostedUIConfigured } from '../../js/config.js?v=12';
import {
  confirmSignUp,
  getSession,
  handleOAuthCallback,
  resendConfirmationCode,
  signInWithEmail,
  signUpWithEmail,
  startOAuthSignIn,
} from '../../js/cognito-auth.js?v=12';

const CHATBOT_URL = '../chatbotpage/index.html';

const els = {
  tabSignIn: document.getElementById('tabSignIn'),
  tabSignUp: document.getElementById('tabSignUp'),
  authTitle: document.getElementById('authTitle'),
  authAlert: document.getElementById('authAlert'),
  authForm: document.getElementById('authForm'),
  verifyForm: document.getElementById('verifyForm'),
  nameFieldGroup: document.getElementById('nameFieldGroup'),
  fullName: document.getElementById('fullName'),
  emailInput: document.getElementById('emailInput'),
  passwordInput: document.getElementById('passwordInput'),
  togglePasswordBtn: document.getElementById('togglePasswordBtn'),
  submitAuthBtn: document.getElementById('submitAuthBtn'),
  verifyCodeInput: document.getElementById('verifyCodeInput'),
  verifySubmitBtn: document.getElementById('verifySubmitBtn'),
  resendCodeBtn: document.getElementById('resendCodeBtn'),
  backToSignInBtn: document.getElementById('backToSignInBtn'),
  googleSignInBtn: document.getElementById('googleSignInBtn'),
};

let authMode = 'signin'; // 'signin' | 'signup' | 'verify'
let pendingEmail = '';

function showAlert(message, type = 'error') {
  els.authAlert.textContent = message;
  els.authAlert.classList.toggle('is-success', type === 'success');
  els.authAlert.hidden = false;
}

function clearAlert() {
  els.authAlert.hidden = true;
  els.authAlert.textContent = '';
}

function setLoading(button, isLoading, defaultLabel) {
  button.disabled = isLoading;
  const labelTarget = button.querySelector('.btn-text') || button;
  labelTarget.textContent = isLoading ? 'Please wait...' : defaultLabel;
}

function setMode(mode) {
  authMode = mode;
  clearAlert();

  if (mode === 'verify') {
    els.authForm.hidden = true;
    els.verifyForm.hidden = false;
    els.authTitle.textContent = 'Verify Email';
    return;
  }

  els.authForm.hidden = false;
  els.verifyForm.hidden = true;
  els.authTitle.textContent = 'GuideSync Lens';

  const isSignUp = mode === 'signup';
  els.tabSignIn.classList.toggle('is-active', !isSignUp);
  els.tabSignUp.classList.toggle('is-active', isSignUp);
  els.tabSignIn.setAttribute('aria-selected', String(!isSignUp));
  els.tabSignUp.setAttribute('aria-selected', String(isSignUp));

  els.nameFieldGroup.hidden = !isSignUp;
  els.passwordInput.autocomplete = isSignUp ? 'new-password' : 'current-password';

  const submitLabel = isSignUp ? 'Create Account' : 'Continue with Email';
  els.submitAuthBtn.querySelector('.btn-text').textContent = submitLabel;
}

async function initAuthPage() {
  if (getSession()) {
    window.location.replace(CHATBOT_URL);
    return;
  }

  try {
    const oauthSession = await handleOAuthCallback();
    if (oauthSession) {
      window.location.replace(CHATBOT_URL);
    }
  } catch (err) {
    showAlert(err.message || 'Google sign-in could not be completed.');
  }
}

els.tabSignIn.addEventListener('click', () => setMode('signin'));
els.tabSignUp.addEventListener('click', () => setMode('signup'));

els.togglePasswordBtn.addEventListener('click', () => {
  const isHidden = els.passwordInput.type === 'password';
  els.passwordInput.type = isHidden ? 'text' : 'password';
  els.togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
});

els.authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();

  const name = els.fullName.value.trim();
  const email = els.emailInput.value.trim();
  const password = els.passwordInput.value;

  if (!email || !password) {
    showAlert('Please enter your email and password.');
    return;
  }

  if (authMode === 'signup' && !name) {
    showAlert('Please enter your full name.');
    return;
  }

  const isJuryLogin =
    authMode === 'signin' && email.toLowerCase() === 'jury@example.com';

  if (!isJuryLogin && !isCognitoConfigured()) {
    showAlert('Add your Amazon Cognito User Pool ID & Client ID in js/config.js first.');
    return;
  }

  const defaultLabel = authMode === 'signup' ? 'Create Account' : 'Continue with Email';
  setLoading(els.submitAuthBtn, true, defaultLabel);

  try {
    if (authMode === 'signup') {
      const res = await signUpWithEmail(name, email, password);
      pendingEmail = email;
      if (res.UserConfirmed) {
        await signInWithEmail(email, password);
        window.location.replace(CHATBOT_URL);
        return;
      }
      setMode('verify');
      showAlert(`Verification code sent to ${pendingEmail}.`, 'success');
    } else {
      await signInWithEmail(email, password);
      window.location.replace(CHATBOT_URL);
    }
  } catch (err) {
    if (String(err.code).includes('UserNotConfirmedException')) {
      pendingEmail = email;
      setMode('verify');
      showAlert(`Please verify the code sent to ${pendingEmail}.`);
      return;
    }
    showAlert(err.message || 'Authentication failed.');
  } finally {
    setLoading(els.submitAuthBtn, false, defaultLabel);
  }
});

els.verifyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();
  const code = els.verifyCodeInput.value.trim();
  if (!code) {
    showAlert('Enter the verification code.');
    return;
  }

  setLoading(els.verifySubmitBtn, true, 'Verify & Continue');
  try {
    await confirmSignUp(pendingEmail, code);
    const password = els.passwordInput.value;
    if (password) {
      await signInWithEmail(pendingEmail, password);
      window.location.replace(CHATBOT_URL);
    } else {
      setMode('signin');
      showAlert('Email verified. Please sign in.', 'success');
    }
  } catch (err) {
    showAlert(err.message || 'Invalid verification code.');
  } finally {
    setLoading(els.verifySubmitBtn, false, 'Verify & Continue');
  }
});

els.resendCodeBtn.addEventListener('click', async () => {
  clearAlert();
  try {
    await resendConfirmationCode(pendingEmail);
    showAlert('A new verification code has been sent.', 'success');
  } catch (err) {
    showAlert(err.message || 'Could not resend verification code.');
  }
});

els.backToSignInBtn.addEventListener('click', () => setMode('signin'));

els.googleSignInBtn.addEventListener('click', async () => {
  clearAlert();
  if (!isHostedUIConfigured()) {
    showAlert('Add cognito.domain and cognito.clientId in js/config.js first.');
    return;
  }
  try {
    await startOAuthSignIn('Google');
  } catch (err) {
    showAlert(err.message || 'Could not start Google sign-in.');
  }
});

initAuthPage();
