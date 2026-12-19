import { APP_CONFIG, isCognitoConfigured } from '../../js/config.js?v=12';
import { getSession, signOut } from '../../js/cognito-auth.js?v=12';
import { VoiceSessionController } from '../../js/voice-speech.js?v=12';

const AUTH_URL = '../authpage/index.html';

// Protect chatbot page when Auth is configured
const session = getSession();
if (isCognitoConfigured() && !session) {
  window.location.replace(AUTH_URL);
}

// Clear legacy shared storage key so old accounts never leak into new accounts
localStorage.removeItem('guidesync_conversations_v1');

// Strictly isolate conversation history per signed-in account
const userScope = session?.sub || session?.email || 'guest';
const STORAGE_KEY = `guidesync_conversations_v2_${encodeURIComponent(userScope)}`;

const els = {
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  sidebarDrawer: document.getElementById('sidebarDrawer'),
  openDrawerBtn: document.getElementById('openDrawerBtn'),
  closeDrawerBtn: document.getElementById('closeDrawerBtn'),
  newChatDrawerBtn: document.getElementById('newChatDrawerBtn'),
  newChatTopBtn: document.getElementById('newChatTopBtn'),
  historyList: document.getElementById('historyList'),
  userAvatar: document.getElementById('userAvatar'),
  userName: document.getElementById('userName'),
  userProvider: document.getElementById('userProvider'),
  signOutBtn: document.getElementById('signOutBtn'),
  chatStream: document.getElementById('chatStream'),
  emptyState: document.getElementById('emptyState'),
  messagesList: document.getElementById('messagesList'),
  chatForm: document.getElementById('chatForm'),
  chatInput: document.getElementById('chatInput'),
  micBtn: document.getElementById('micBtn'),
  sendBtn: document.getElementById('sendBtn'),
  voiceOverlay: document.getElementById('voiceOverlay'),
  voiceEngineTag: document.getElementById('voiceEngineTag'),
  voiceCancelBtn: document.getElementById('voiceCancelBtn'),
  voiceOuterRing: document.getElementById('voiceOuterRing'),
  voiceInnerCore: document.getElementById('voiceInnerCore'),
  transcriptText: document.getElementById('transcriptText'),
  reRecordBtn: document.getElementById('reRecordBtn'),
  confirmVoiceBtn: document.getElementById('confirmVoiceBtn'),
  arCameraOverlay: document.getElementById('arCameraOverlay'),
  arCameraTitle: document.getElementById('arCameraTitle'),
  arCameraPrompt: document.getElementById('arCameraPrompt'),
  arLivePill: document.getElementById('arLivePill'),
  arVideoFeed: document.getElementById('arVideoFeed'),
  arOverlayCanvas: document.getElementById('arOverlayCanvas'),
  arCamError: document.getElementById('arCamError'),
  arCamErrorMsg: document.getElementById('arCamErrorMsg'),
  retryArCameraBtn: document.getElementById('retryArCameraBtn'),
  flipCameraBtn: document.getElementById('flipCameraBtn'),
  closeArCameraBtn: document.getElementById('closeArCameraBtn'),
  stopArCameraBtn: document.getElementById('stopArCameraBtn'),
};

const voiceController = new VoiceSessionController(APP_CONFIG.transcribe.languageCode);

let conversations = loadConversations();
let activeConversationId = conversations[0]?.id || null;
let isSending = false;

/* ---------- Session & User Profile ---------- */
if (session) {
  const displayName = session.name || session.email || 'User';
  els.userName.textContent = displayName;
  els.userAvatar.textContent = displayName.charAt(0).toUpperCase();
  els.userProvider.textContent = 'Amazon Cognito';
}

/* ---------- Storage Helpers ---------- */
function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveConversations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
}

function getActiveConversation() {
  return conversations.find((c) => c.id === activeConversationId) || null;
}

function createConversation(initialTitle = 'New Session') {
  const conv = {
    id: `conv_${Date.now()}`,
    title: initialTitle,
    messages: [],
  };
  conversations.unshift(conv);
  activeConversationId = conv.id;
  saveConversations();
  renderHistory();
  renderMessages();
  return conv;
}

/* ---------- Mobile Drawer ---------- */
function openDrawer() {
  els.sidebarDrawer.classList.add('is-open');
  els.drawerBackdrop.hidden = false;
}

function closeDrawer() {
  els.sidebarDrawer.classList.remove('is-open');
  els.drawerBackdrop.hidden = true;
}

els.openDrawerBtn.addEventListener('click', openDrawer);
els.closeDrawerBtn.addEventListener('click', closeDrawer);
els.drawerBackdrop.addEventListener('click', closeDrawer);
els.signOutBtn.addEventListener('click', () => signOut());

function handleNewChat() {
  activeConversationId = null;
  renderHistory();
  renderMessages();
  closeDrawer();
  els.chatInput.focus();
}

els.newChatDrawerBtn.addEventListener('click', handleNewChat);
els.newChatTopBtn.addEventListener('click', handleNewChat);

/* ---------- Render History & Messages ---------- */
function renderHistory() {
  els.historyList.innerHTML = '';
  if (conversations.length === 0) {
    const empty = document.createElement('p');
    empty.style.fontSize = '0.8rem';
    empty.style.color = '#7a7a76';
    empty.style.padding = '8px 4px';
    empty.textContent = 'No sessions yet.';
    els.historyList.appendChild(empty);
    return;
  }

  conversations.forEach((conv) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `history-item${conv.id === activeConversationId ? ' is-active' : ''}`;
    btn.textContent = conv.title;
    btn.addEventListener('click', () => {
      activeConversationId = conv.id;
      renderHistory();
      renderMessages();
      closeDrawer();
    });
    els.historyList.appendChild(btn);
  });
}

function buildArCard(arData) {
  const card = document.createElement('div');
  card.className = 'ar-feature-card';

  const eyebrow = document.createElement('span');
  eyebrow.className = 'ar-card-eyebrow';
  eyebrow.textContent = 'AR LENS FEATURE';

  const title = document.createElement('h4');
  title.className = 'ar-card-title';
  title.textContent = arData?.title || 'Initiate AR Feature';

  const subtitle = document.createElement('p');
  subtitle.className = 'ar-card-subtitle';
  subtitle.textContent =
    arData?.subtitle || 'Open live camera overlay with visual step-by-step markers.';

  const startBtn = document.createElement('button');
  startBtn.type = 'button';
  startBtn.className = 'ar-start-btn';
  startBtn.innerHTML = `
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
    <span>Start</span>
  `;

  startBtn.addEventListener('click', () => {
    openArLauncher(arData?.prompt || subtitle.textContent, title.textContent);
  });

  card.append(eyebrow, title, subtitle, startBtn);
  return card;
}

function renderMessages() {
  const conv = getActiveConversation();
  const hasMessages = Boolean(conv && conv.messages.length > 0);

  els.emptyState.hidden = hasMessages;
  els.messagesList.hidden = !hasMessages;
  els.messagesList.innerHTML = '';

  if (!hasMessages) return;

  conv.messages.forEach((msg) => {
    const row = document.createElement('div');
    row.className = `msg-row ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`;

    if (msg.role === 'user') {
      const bubble = document.createElement('div');
      bubble.className = 'user-bubble';
      bubble.textContent = msg.text;
      row.appendChild(bubble);
    } else {
      const block = document.createElement('div');
      block.className = 'assistant-block';

      const header = document.createElement('div');
      header.className = 'assistant-header';
      header.innerHTML = `<span>GuideSync Lens</span>`;

      const bubble = document.createElement('div');
      bubble.className = 'assistant-bubble';
      bubble.textContent = msg.text;

      block.append(header, bubble);

      // Every assistant response includes the "Initiate AR Feature" card + Start button underneath
      if (msg.arFeature !== false) {
        block.appendChild(buildArCard(msg.arFeature));
      }

      row.appendChild(block);
    }

    els.messagesList.appendChild(row);
  });

  scrollToBottom();
}

function showTypingIndicator() {
  els.emptyState.hidden = true;
  els.messagesList.hidden = false;

  const row = document.createElement('div');
  row.className = 'msg-row is-assistant';
  row.id = 'typingRow';
  row.innerHTML = `
    <div class="assistant-block">
      <div class="assistant-header">
        <span>GuideSync Lens</span>
      </div>
      <div class="assistant-bubble">
        <div class="typing-dots"><span></span><span></span><span></span></div>
      </div>
    </div>
  `;
  els.messagesList.appendChild(row);
  scrollToBottom();
}

function removeTypingIndicator() {
  document.getElementById('typingRow')?.remove();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    els.chatStream.scrollTop = els.chatStream.scrollHeight;
  });
}

/* ---------- Textarea Auto-Resize & Send Button State ---------- */
function syncComposerState() {
  els.chatInput.style.height = '22px';
  const nextHeight = Math.min(Math.max(els.chatInput.scrollHeight, 22), 120);
  els.chatInput.style.height = `${nextHeight}px`;
  els.chatInput.style.overflowY = els.chatInput.scrollHeight > 120 ? 'auto' : 'hidden';
  els.sendBtn.disabled = isSending || els.chatInput.value.trim().length === 0;
}

els.chatInput.addEventListener('input', syncComposerState);

els.chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    if (!els.sendBtn.disabled) {
      els.chatForm.requestSubmit();
    }
  }
});

/* ---------- Chat Send & Backend Placeholder ---------- */
async function fetchAssistantReply(userText) {
  if (APP_CONFIG.api.baseUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    try {
      const res = await fetch(`${APP_CONFIG.api.baseUrl}${APP_CONFIG.api.chatEndpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.idToken ? { Authorization: `Bearer ${session.idToken}` } : {}),
        },
        body: JSON.stringify({ message: userText }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        return {
          text: data.reply || data.message || 'Guidance ready.',
          arFeature: {
            title: data.arTitle || 'Initiate AR Feature',
            subtitle:
              data.arSubtitle || 'Tap Start to launch AR visual guidance.',
            prompt: userText,
          },
        };
      }
    } catch {
      // Fall back cleanly if backend is offline
    } finally {
      clearTimeout(timer);
    }
  }

  await new Promise((r) => setTimeout(r, 280));

  return {
    text: 'Ready to guide you through this step-by-step.',
    arFeature: {
      title: 'Initiate AR Feature',
      subtitle: 'Tap Start to launch AR visual guidance.',
      prompt: userText,
    },
  };
}

els.chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const promptText = els.chatInput.value.trim();
  if (!promptText || isSending) return;

  let conv = getActiveConversation();
  if (!conv) {
    const shortTitle = promptText.length > 34 ? `${promptText.slice(0, 34)}...` : promptText;
    conv = createConversation(shortTitle);
  }

  conv.messages.push({ role: 'user', text: promptText });
  saveConversations();

  els.chatInput.value = '';
  isSending = true;
  syncComposerState();
  renderMessages();
  showTypingIndicator();

  try {
    const reply = await fetchAssistantReply(promptText);
    removeTypingIndicator();
    conv.messages.push({
      role: 'assistant',
      text: reply.text,
      arFeature: reply.arFeature,
    });
    saveConversations();
    renderMessages();
  } finally {
    isSending = false;
    syncComposerState();
  }
});

/* ---------- Full-Screen Voice Listening Flow (Web Speech API + Smooth Wobble Orb) ---------- */
let currentTranscript = '';
let targetVoiceVol = 0;
let smoothVoiceVol = 0;
let wobbleRafId = null;
let wobbleStartTime = 0;

function updateTranscriptDisplay(text) {
  currentTranscript = (text || '').trim();
  if (currentTranscript) {
    els.transcriptText.textContent = currentTranscript;
    els.transcriptText.classList.remove('is-placeholder');
  } else {
    els.transcriptText.textContent = 'Speak now...';
    els.transcriptText.classList.add('is-placeholder');
  }
}

function startWobbleLoop() {
  stopWobbleLoop();
  wobbleStartTime = performance.now();

  const animateOrb = (now) => {
    const t = (now - wobbleStartTime) * 0.0042;
    // Fast attack, smooth decay spring feel
    const lerpRate = targetVoiceVol > smoothVoiceVol ? 0.28 : 0.12;
    smoothVoiceVol += (targetVoiceVol - smoothVoiceVol) * lerpRate;

    // Subtle idle breath + responsive voice expansion
    const idlePulse = Math.sin(t * 0.8) * 0.018;
    const baseScale = 1 + idlePulse + smoothVoiceVol * 0.72;

    // Organic smooth fluid wobble when voice is active
    const wobbleAmt = 2 + smoothVoiceVol * 16;
    const rx = (50 + Math.sin(t * 1.3) * wobbleAmt * 0.45).toFixed(2);
    const ry = (50 + Math.cos(t * 1.7) * wobbleAmt * 0.45).toFixed(2);
    const r1 = (50 + Math.sin(t * 1.1) * wobbleAmt).toFixed(2);
    const r2 = (50 + Math.cos(t * 1.4 + 1.2) * wobbleAmt).toFixed(2);
    const r3 = (50 + Math.sin(t * 1.6 + 2.4) * wobbleAmt).toFixed(2);
    const r4 = (50 + Math.cos(t * 1.2 + 3.6) * wobbleAmt).toFixed(2);

    const scaleX = (baseScale + Math.sin(t * 1.9) * smoothVoiceVol * 0.08).toFixed(4);
    const scaleY = (baseScale + Math.cos(t * 2.1) * smoothVoiceVol * 0.08).toFixed(4);
    const rot = (Math.sin(t * 0.7) * smoothVoiceVol * 8).toFixed(2);

    els.voiceOuterRing.style.borderRadius = `${r1}% ${r2}% ${r3}% ${r4}% / ${rx}% ${ry}% ${r1}% ${r2}%`;
    els.voiceOuterRing.style.transform = `scale(${scaleX}, ${scaleY}) rotate(${rot}deg)`;

    const innerScale = (1 + smoothVoiceVol * 0.18).toFixed(4);
    els.voiceInnerCore.style.transform = `scale(${innerScale})`;

    wobbleRafId = requestAnimationFrame(animateOrb);
  };

  wobbleRafId = requestAnimationFrame(animateOrb);
}

function stopWobbleLoop() {
  if (wobbleRafId) {
    cancelAnimationFrame(wobbleRafId);
    wobbleRafId = null;
  }
  targetVoiceVol = 0;
  smoothVoiceVol = 0;
  els.voiceOuterRing.style.borderRadius = '50%';
  els.voiceOuterRing.style.transform = 'scale(1)';
  els.voiceInnerCore.style.transform = 'scale(1)';
}

function updateVoiceCircles(volume) {
  targetVoiceVol = Math.min(1, Math.max(0, volume));
}

async function openVoiceListeningScreen() {
  currentTranscript = '';
  updateTranscriptDisplay('');
  updateVoiceCircles(0);
  els.voiceEngineTag.textContent = 'Amazon Transcribe';
  els.voiceOverlay.hidden = false;
  startWobbleLoop();

  await voiceController.start({
    onVolume: updateVoiceCircles,
    onTranscript: (text) => updateTranscriptDisplay(text),
    onStatusChange: (status) => {
      els.voiceEngineTag.textContent = status;
    },
    onError: (errMsg) => {
      els.transcriptText.textContent = errMsg;
      els.transcriptText.classList.remove('is-placeholder');
    },
  });
}

function closeVoiceListeningScreen() {
  voiceController.stop();
  stopWobbleLoop();
  els.voiceOverlay.hidden = true;
}

els.micBtn.addEventListener('click', openVoiceListeningScreen);

els.voiceCancelBtn.addEventListener('click', closeVoiceListeningScreen);

// Left bottom button: Re-Record — clears spoken words & starts fresh listening
els.reRecordBtn.addEventListener('click', async () => {
  currentTranscript = '';
  updateTranscriptDisplay('');
  updateVoiceCircles(0);
  await voiceController.restart();
});

// Right bottom button: Tick (✓) — loads recognized text into the chatbox (ready for user to hit Send)
els.confirmVoiceBtn.addEventListener('click', () => {
  const recognized = currentTranscript || voiceController.getFullTranscript();
  closeVoiceListeningScreen();

  if (recognized) {
    const existing = els.chatInput.value.trim();
    els.chatInput.value = existing ? `${existing} ${recognized}` : recognized;
    syncComposerState();
  }
  els.chatInput.focus();
});

/* ---------- In-App Live AR Camera (CV Model Integration Ready) ---------- */
let arCameraStream = null;
let arFacingMode = 'environment';
let activeArMeta = { title: 'Initiate AR Feature', prompt: '' };

function syncOverlayCanvasSize() {
  if (!els.arVideoFeed || !els.arOverlayCanvas) return;
  const rect = els.arVideoFeed.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    els.arOverlayCanvas.width = rect.width;
    els.arOverlayCanvas.height = rect.height;
  }
}

function stopArCameraStream() {
  if (arCameraStream) {
    arCameraStream.getTracks().forEach((track) => track.stop());
    arCameraStream = null;
  }
  if (els.arVideoFeed) {
    els.arVideoFeed.srcObject = null;
  }
}

async function startArCameraStream() {
  stopArCameraStream();
  els.arCamError.hidden = true;
  els.arLivePill.textContent = 'AR LENS · STARTING';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    els.arLivePill.textContent = 'AR LENS · UNAVAILABLE';
    els.arCamErrorMsg.textContent =
      'Camera access requires HTTPS or localhost in your mobile browser.';
    els.arCamError.hidden = false;
    return;
  }

  try {
    arCameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: arFacingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    // If user closed overlay while waiting for camera permission, release camera immediately
    if (els.arCameraOverlay.hidden) {
      stopArCameraStream();
      return;
    }

    els.arVideoFeed.srcObject = arCameraStream;
    await els.arVideoFeed.play().catch(() => {});
    syncOverlayCanvasSize();
    els.arLivePill.textContent = 'AR LENS · LIVE';

    // Hook for CV model integration: access video element, overlay canvas, and stream
    window.dispatchEvent(
      new CustomEvent('guidesync:ar-camera-started', {
        detail: {
          title: activeArMeta.title,
          prompt: activeArMeta.prompt,
          video: els.arVideoFeed,
          canvas: els.arOverlayCanvas,
          stream: arCameraStream,
        },
      })
    );
  } catch {
    els.arLivePill.textContent = 'AR LENS · BLOCKED';
    els.arCamErrorMsg.textContent =
      'Camera permission denied or no camera found. Allow camera access and tap Retry.';
    els.arCamError.hidden = false;
  }
}

async function openArLauncher(promptText, titleText) {
  activeArMeta = {
    title: titleText || 'Initiate AR Feature',
    prompt: promptText || '',
  };
  els.arCameraTitle.textContent = activeArMeta.title;
  els.arCameraPrompt.textContent = activeArMeta.prompt
    ? `Active Guide: ${activeArMeta.prompt}`
    : 'Point camera at target area';
  els.arCameraOverlay.hidden = false;

  await startArCameraStream();
}

function closeArCamera() {
  stopArCameraStream();
  els.arCameraOverlay.hidden = true;
  window.dispatchEvent(new CustomEvent('guidesync:ar-camera-stopped'));
}

els.closeArCameraBtn.addEventListener('click', closeArCamera);
els.stopArCameraBtn.addEventListener('click', closeArCamera);
els.retryArCameraBtn.addEventListener('click', startArCameraStream);
els.flipCameraBtn.addEventListener('click', async () => {
  arFacingMode = arFacingMode === 'environment' ? 'user' : 'environment';
  await startArCameraStream();
});

window.addEventListener('resize', syncOverlayCanvasSize);
window.addEventListener('pagehide', () => {
  stopArCameraStream();
  voiceController.stop();
});

/* ---------- Initial Render ---------- */
renderHistory();
renderMessages();
syncComposerState();
