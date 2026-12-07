// Records one spoken turn. Stops on its own after a short pause once she's spoken
// (same thresholds as Snehal's front-end), at 30 seconds, or when she taps.
// Reports the mic level so the waveform can move with her voice.

const SPEECH_LEVEL = 0.025;
const MIN_SPEECH_MS = 180;
const PAUSE_MS = 1150;
const MAX_MS = 30_000; // her backend's cap

export type Recording = {
  /** Stop now and get the audio (null if nothing usable was recorded). */
  stop: () => void;
  /** Stop and throw the audio away. */
  cancel: () => void;
  /** Resolves with the audio when recording ends (auto or tapped), or null. */
  done: Promise<Blob | null>;
};

export class MicError extends Error {}

export async function startRecording(onLevel: (level: number) => void): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    throw new MicError("This browser can't record here. You can type instead.");
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new MicError("This browser can't record in a format I understand. You can type instead.");

  let input: MediaStream;
  try {
    input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new MicError('I need microphone access to listen. You can allow it in the browser, or type instead.');
  }

  const recorder = new MediaRecorder(input, { mimeType: mime });
  const chunks: Blob[] = [];
  let cancelled = false;
  let heard = false;
  let speechStart: number | null = null;
  let lastSpeech = 0;
  const started = performance.now();

  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(input).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let frame = 0;

  const tick = () => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length);
    onLevel(level);
    const now = performance.now();
    if (level >= SPEECH_LEVEL) {
      speechStart ??= now;
      lastSpeech = now;
      if (now - speechStart >= MIN_SPEECH_MS) heard = true;
    } else speechStart = null;
    if ((heard && now - lastSpeech >= PAUSE_MS) || now - started >= MAX_MS) return stop();
    frame = requestAnimationFrame(tick);
  };

  const cleanup = () => {
    cancelAnimationFrame(frame);
    input.getTracks().forEach((t) => t.stop());
    void audio.close();
    onLevel(0);
  };

  const done = new Promise<Blob | null>((resolve) => {
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      cleanup();
      const blob = new Blob(chunks, { type: recorder.mimeType || mime });
      resolve(cancelled || !blob.size ? null : blob);
    };
    recorder.onerror = () => {
      cleanup();
      resolve(null);
    };
  });

  function stop() {
    if (recorder.state === 'recording') recorder.stop();
  }

  recorder.start();
  frame = requestAnimationFrame(tick);
  return {
    stop,
    cancel: () => {
      cancelled = true;
      stop();
    },
    done,
  };
}

/** "I'm done" / "finish my check-in" said as a whole turn. */
export const isFinishCommand = (text: string) =>
  /^(i'?m done|i am done|that'?s (all|it)|(please )?(finish|end)( my| the| this)? check[ -]?in)[.!]*$/i.test(
    text.trim().replace(/[’‘]/g, "'").replace(/[.,!?]+$/, ''),
  );
