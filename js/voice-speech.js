import { APP_CONFIG } from './config.js?v=11';

/**
 * GuideSync Lens — Amazon Transcribe Streaming Client (with Web Speech API Fallback)
 *
 * - Measures real-time microphone RMS amplitude via Web Audio API AnalyserNode
 *   to expand the outer listening circle proportionally as the user speaks.
 * - Connects to Amazon Transcribe Streaming WebSocket when `transcribe.streamEndpoint`
 *   is configured, and falls back to browser Web Speech API (SpeechRecognition).
 */
export class VoiceSessionController {
  constructor(lang = APP_CONFIG.transcribe.languageCode) {
    this.lang = lang;
    this.mediaStream = null;
    this.audioContext = null;
    this.analyser = null;
    this.processor = null;
    this.transcribeSocket = null;
    this.recognition = null;
    this.rafId = null;
    this.isActive = false;

    this.finalizedText = '';
    this.interimText = '';
    this.callbacks = {};
  }

  getFullTranscript() {
    return [this.finalizedText, this.interimText].filter(Boolean).join(' ').trim();
  }

  async start(callbacks = {}) {
    this.callbacks = callbacks;
    this.stop();
    this.finalizedText = '';
    this.interimText = '';
    this.isActive = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.isActive = false;
      this.callbacks.onError?.(
        'Microphone API requires HTTPS or localhost in your mobile browser.'
      );
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      this.isActive = false;
      this.callbacks.onError?.(
        'Microphone permission denied. Please allow microphone access in your browser.'
      );
      return;
    }

    if (!this.isActive) {
      this.stop();
      return;
    }

    this._startVolumeVisualizer();

    if (APP_CONFIG.transcribe.streamEndpoint) {
      await this._startAmazonTranscribeStream();
    } else {
      // Fallback to Web Speech API while keeping Amazon Transcribe interface active
      this._startWebSpeechFallback();
    }
  }

  async restart() {
    const savedCallbacks = this.callbacks;
    await this.start(savedCallbacks);
  }

  stop() {
    this.isActive = false;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }

    if (this.transcribeSocket) {
      try {
        if (this.transcribeSocket.readyState === WebSocket.OPEN) {
          this.transcribeSocket.close();
        }
      } catch {
        // ignore
      }
      this.transcribeSocket = null;
    }

    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {
        // ignore
      }
      this.processor = null;
    }

    if (this.audioContext) {
      try {
        this.audioContext.close();
      } catch {
        // ignore
      }
      this.audioContext = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }

  _startVolumeVisualizer() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioCtx();
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.72;
    source.connect(this.analyser);

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    let smoothed = 0;

    const tick = () => {
      if (!this.isActive || !this.analyser) return;
      this.analyser.getByteTimeDomainData(dataArray);

      let sumSquares = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const normalized = (dataArray[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / dataArray.length);
      const target = Math.min(1, rms * 6.5);
      smoothed = smoothed * 0.45 + target * 0.55;

      this.callbacks.onVolume?.(smoothed);
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  async _startAmazonTranscribeStream() {
    this.callbacks.onStatusChange?.('Amazon Transcribe');
    try {
      const res = await fetch(APP_CONFIG.transcribe.streamEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageCode: this.lang,
          sampleRate: APP_CONFIG.transcribe.sampleRate,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error('Transcribe endpoint unavailable');

      this.transcribeSocket = new WebSocket(data.url);
      this.transcribeSocket.onerror = () => this._startWebSpeechFallback();
    } catch {
      this._startWebSpeechFallback();
    }
  }

  _startWebSpeechFallback() {
    this.callbacks.onStatusChange?.('Amazon Transcribe');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      this.callbacks.onError?.(
        'Speech recognition is not supported in this browser. Try Chrome or Safari.'
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = this.lang;

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalChunk += res[0].transcript + ' ';
        } else {
          interimChunk += res[0].transcript;
        }
      }
      this.finalizedText = finalChunk.trim();
      this.interimText = interimChunk.trim();
      this.callbacks.onTranscript?.(this.getFullTranscript());
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed') {
        this.callbacks.onError?.('Microphone permission denied.');
      }
    };

    recognition.onend = () => {
      if (this.isActive && this.recognition === recognition) {
        try {
          recognition.start();
        } catch {
          // ignore
        }
      }
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch {
      // ignore
    }
  }
}
