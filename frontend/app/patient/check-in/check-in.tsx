"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { playPcm } from "./pcm-playback";
import { turnDetector, voiceCommand } from "./turn-detection";

type Turn = { id: string; text: string; reply: string; kind: string; step?: string | null };
type Observation = {
  category: string; label: string; presence: string; timing: string;
  frequency: string | null; severity: number | null; severity_scale: string | null;
  duration: string | null; onset: string | null; details: string | null;
  evidence: string | null; turn_id: string | null;
};
type Checkin = { id: string; version: number; turns: Turn[]; observations: Observation[] };
type Consent = { purpose: string; granted: boolean };
const categories = ["symptom", "cycle", "sleep", "mood", "cognition", "treatment", "daily_activity", "work", "relationships", "support"];
const empty: Observation = { category: "symptom", label: "", presence: "unknown", timing: "unknown", frequency: null,
  severity: null, severity_scale: null, duration: null, onset: null, details: null, evidence: null, turn_id: null };
const labels: Record<string, string> = {
  voice_processing: "Allow audio processing for transcription and AI speech",
  conversational_ai: "Allow AI processing of my fictional check-in text",
  confirmed_history_context: "Allow AI to use my recent confirmed check-ins",
};
const consentNames = Object.keys(labels);
const primary = { className: "rounded-xl border border-line bg-panel px-4 text-primary hover:bg-lavender" };
const selectClass = "min-h-12 w-full rounded-xl border border-line bg-background px-3";

function timingEnabled() {
  return new URLSearchParams(window.location.search).get("voiceTiming") === "1";
}

function voiceTiming(stage: string, milliseconds: number) {
  if (timingEnabled()) {
    window.dispatchEvent(new CustomEvent("hercircle:voice-timing", {
      detail: { stage, milliseconds: Math.round(milliseconds) },
    }));
  }
}

function reportElapsed(stage: string, start: number) {
  voiceTiming(stage, performance.now() - start);
}

function timePlayback(stage: string) {
  const start = performance.now();
  return () => reportElapsed(stage, start);
}

function measureUpload(url: string, data: FormData) {
  return new Promise<Response>((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open("POST", url);
    upload.timeout = 90_000;
    const started = performance.now();
    upload.upload.onload = () => reportElapsed("upload_client", started);
    upload.onload = () => resolve(new Response(upload.responseText, {
      status: upload.status,
      headers: { "Server-Timing": upload.getResponseHeader("Server-Timing") ?? "" },
    }));
    upload.onerror = upload.ontimeout = () => reject(new Error("The recording could not be uploaded. Try again."));
    upload.send(data);
  });
}

async function api(path: string, method = "POST", data?: FormData | object, signal?: AbortSignal, accept?: string) {
  const multipart = data instanceof FormData;
  const started = performance.now();
  const url = `/api/checkin/${path}`;
  const response = multipart && !signal && timingEnabled()
    ? await measureUpload(url, data) : await fetch(url, {
    method, signal, headers: { ...(data && !multipart ? { "Content-Type": "application/json" } : {}),
      ...(accept ? { Accept: accept } : {}) },
    body: data ? multipart ? data : JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error?.message ?? "The request did not complete. Try again.");
  }
  const stage = path.endsWith("/speech") ? "speech_request"
    : path === "voice/transcriptions" ? "transcription_request"
      : path.endsWith("/turns") ? "turn_request" : path.endsWith("/finish") ? "review_request" : null;
  if (stage) {
    voiceTiming(stage, performance.now() - started);
    for (const match of (response.headers.get("Server-Timing") ?? "").matchAll(/(upload_read|stt|llm|tts_first_audio|tts|extraction);dur=([0-9.]+)/g)) {
      voiceTiming(match[1], Number(match[2]));
    }
  }
  return response;
}

function stopAudio(audio: HTMLAudioElement | null) {
  audio?.pause();
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

export function CheckIn({ initialConsents, embedded = false }: { initialConsents: Consent[]; embedded?: boolean }) {
  const Container = embedded ? "section" : "main";
  const Heading = embedded ? "h2" : "h1";
  const [consents, setConsents] = useState(Object.fromEntries(initialConsents.map((item) => [item.purpose, item.granted])));
  const [session, setSession] = useState<Checkin | null>(null);
  const [state, setState] = useState("Ready");
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");
  const [transcribed, setTranscribed] = useState(false);
  const [review, setReview] = useState<Observation[] | null>(null);
  const [confirmed, setConfirmed] = useState<Observation[] | null>(null);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(null);
  const [speechMode, setSpeechMode] = useState("natural");
  const [muted, setMuted] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [autoListening, setAutoListening] = useState(false);
  const handsFree = useRef(false);
  const voicePaused = useRef(true);
  const audioContext = useRef<AudioContext | null>(null);
  const stopDetection = useRef<(() => void) | null>(null);
  const [voiceFallback, setVoiceFallback] = useState<Turn | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopCapture = useRef<(() => void) | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelCapture = useRef(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const audioURL = useRef("");
  const playing = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const mutedRef = useRef(false);
  const speechEndedAt = useRef<number | null>(null);
  const cachedAudio = useRef<{ turn: string; blob: Blob } | null>(null);

  useEffect(() => {
    alive.current = true;
    voiceTiming("ready", 0);
    return () => {
      alive.current = false;
      handsFree.current = false;
      cancelCapture.current = true;
      playing.current?.abort();
      stopAudio(player.current);
      stream.current?.getTracks().forEach((track) => track.stop());
      if (recordingTimer.current) clearTimeout(recordingTimer.current);
      if (audioURL.current) URL.revokeObjectURL(audioURL.current);
      cachedAudio.current = null;
      stopDetection.current?.();
      void audioContext.current?.close();
      audioContext.current = null;
    };
  }, []);

  const waiting = session ? "Awaiting response" : "Ready";
  const locked = ["Requesting microphone permission", "Listening", "Transcribing", "Thinking", "Saving"].includes(state);

  function fail(error: unknown) {
    setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    setState("Error");
  }

  function silence() {
    playing.current?.abort();
    playing.current = null;
    stopAudio(player.current);
    setState((current) => current === "Speaking" ? waiting : current);
  }

  function listen(next: Checkin) {
    if (handsFree.current && alive.current) void record(next);
  }

  function playbackBegan(recordStart: () => void) {
    recordStart();
    if (speechEndedAt.current !== null) {
      reportElapsed("speech_end_to_playback", speechEndedAt.current);
      speechEndedAt.current = null;
    }
  }

  async function play(next: Checkin, turn: Turn, requested = false) {
    if (!alive.current || (voicePaused.current && !requested)) return;
    if (mutedRef.current || !consents.voice_processing) {
      listen(next);
      return;
    }
    if (speechMode === "device" && deviceSpeech(turn, next)) return;
    const playbackStarted = timePlayback("natural_playback_start");
    silence();
    const controller = new AbortController();
    playing.current = controller;
    setState("Speaking");
    setVoiceFallback(null);
    try {
      let blob = cachedAudio.current?.turn === turn.id ? cachedAudio.current.blob : null;
      if (!blob) {
        const context = audioContext.current;
        const pcm = "audio/x-hercircle-pcm";
        const received = timePlayback("tts_stream_received");
        const response = await api(`conversations/${next.id}/turns/${turn.id}/speech`, "POST", undefined,
          controller.signal, context?.state === "running" && typeof context.createBuffer === "function" ? pcm : undefined);
        if (response.headers.get("content-type") === pcm && context) {
          await playPcm(response, context, controller.signal, () => playbackBegan(playbackStarted),
            received);
          if (!controller.signal.aborted) {
            setState("Awaiting response");
            listen(next);
          }
          return;
        }
        blob = await response.blob();
      }
      if (controller.signal.aborted || mutedRef.current) return;
      cachedAudio.current = { turn: turn.id, blob };
      if (audioURL.current) URL.revokeObjectURL(audioURL.current);
      audioURL.current = URL.createObjectURL(blob);
      const audio = new Audio(audioURL.current);
      if (turn.kind === "ordinary" && turn.step !== "review") {
        audio.playbackRate = 1.1;
        audio.preservesPitch = false;
      }
      player.current = audio;
      audio.onplaying = () => { if (!controller.signal.aborted) playbackBegan(playbackStarted); };
      audio.onended = () => {
        if (!controller.signal.aborted) {
          setState("Awaiting response");
          listen(next);
        }
      };
      await audio.play();
    } catch {
      if (controller.signal.aborted) return;
      setVoiceFallback(turn);
      setMessage("Audio could not play. You can replay it, use your device’s voice, or keep reading.");
      setState("Awaiting response");
      listen(next);
    }
  }

  function deviceSpeech(turn: Turn, next?: Checkin) {
    if (!alive.current || !window.speechSynthesis || mutedRef.current || !consents.voice_processing) return false;
    const playbackStarted = timePlayback("device_playback_start");
    silence();
    const utterance = new SpeechSynthesisUtterance(turn.reply);
    utterance.lang = "en-US";
    if (turn.kind === "ordinary") {
      utterance.pitch = 1.12;
      utterance.rate = 1.03;
    }
    const controller = new AbortController();
    playing.current = controller;
    utterance.onstart = () => { if (!controller.signal.aborted) playbackBegan(playbackStarted); };
    const proceed = () => {
      if (controller.signal.aborted || !alive.current) return;
      setState("Awaiting response");
      if (next) listen(next);
    };
    utterance.onend = proceed;
    utterance.onerror = () => {
      if (controller.signal.aborted) return;
      setMessage("Device voice could not play. You can continue by reading the reply.");
      proceed();
    };
    setState("Speaking");
    window.speechSynthesis.speak(utterance);
    return true;
  }

  async function setConsent(purpose: string, granted: boolean) {
    setMessage("");
    try {
      await api(`me/consents/${purpose}`, "PUT", { granted, policy_version: "demo-v1" });
      setConsents((previous) => ({ ...previous, [purpose]: granted }));
      if (purpose === "voice_processing" && !granted) {
        handsFree.current = false;
        silence();
        cachedAudio.current = null;
      }
    } catch (error) {
      fail(error);
    }
  }

  async function start() {
    voicePaused.current = false;
    setMessage("");
    setState("Thinking");
    handsFree.current = automatic && Boolean(consents.voice_processing) && Boolean(window.AudioContext);
    if (consents.voice_processing && window.AudioContext) {
      try {
        audioContext.current ??= new AudioContext();
        await audioContext.current.resume();
      } catch {
        handsFree.current = false;
      }
    }
    setConfirmed(null);
    setConfirmedAt(null);
    setVoiceFallback(null);
    try {
      const next = await (await api("conversations")).json() as Checkin;
      setSession(next);
      setState("Awaiting response");
      if (next.turns[0]) void play(next, next.turns[0]);
    } catch (error) {
      fail(error);
    }
  }

  async function record(next = session) {
    if (!next) return;
    silence();
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      fail(new Error("Microphone recording is unavailable here. You can type your response."));
      return;
    }
    const mime = ["audio/webm;codecs=opus", "audio/mp4"].find((item) => MediaRecorder.isTypeSupported(item));
    if (!mime) {
      fail(new Error("This browser does not support a recording format for this check-in. Try text instead."));
      return;
    }
    setState("Requesting microphone permission");
    cancelCapture.current = false;
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!alive.current || cancelCapture.current) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = input;
      const capture = new MediaRecorder(input, { mimeType: mime });
      recorder.current = capture;
      const chunks: Blob[] = [];
      const step = next.turns.at(-1)?.step;
      const rating = step === "severity";
      speechEndedAt.current = null;
      const detector = turnDetector(rating || step === "frequency");
      let autoDetector = false;
      let manuallyStopped = false;
      let captureError = false;
      // A manually stopped turn is still sent even if it is shorter than the detector threshold.
      stopCapture.current = () => {
        manuallyStopped = true;
        if (capture.state === "recording") capture.stop();
      };
      capture.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      capture.onerror = () => {
        captureError = true;
        handsFree.current = false;
        stopDetection.current?.();
        input.getTracks().forEach((track) => track.stop());
        if (recordingTimer.current) clearTimeout(recordingTimer.current);
        fail(new Error("Recording failed. Try again or type your response."));
      };
      capture.onstop = async () => {
        if (recordingTimer.current) clearTimeout(recordingTimer.current);
        input.getTracks().forEach((track) => track.stop());
        stream.current = null;
        stopDetection.current?.();
        if (cancelCapture.current || captureError || !alive.current) return;
        if (autoDetector && !manuallyStopped && !detector.heardSpeech()) {
          setState("Awaiting response");
          setMessage("Listening paused. Tap the orb to resume.");
          return;
        }
        const blob = new Blob(chunks, { type: capture.mimeType || mime });
        if (!blob.size) {
          fail(new Error("The recording was empty. Try again or type your response."));
          return;
        }
        setState("Transcribing");
        try {
          const body = new FormData();
          body.append("audio", blob, mime.startsWith("audio/webm") ? "recording.webm" : "recording.m4a");
          if (rating) body.append("rating", "true");
          const data = await (await api("voice/transcriptions", "POST", body)).json();
          if (!alive.current) return;
          const transcript = String(data.text);
          const command = voiceCommand(transcript);
          if (command === "finish") {
            await finish(next);
            return;
          }
          setText(transcript);
          setTranscribed(true);
          if (handsFree.current) await send(next, transcript, true);
          else setState("Awaiting response");
        } catch (error) {
          if (alive.current) fail(error);
        }
      };
      capture.start();
      if (handsFree.current && audioContext.current && input.getAudioTracks().length) {
        const source = audioContext.current.createMediaStreamSource(input);
        const analyser = audioContext.current.createAnalyser();
        const samples = new Float32Array(analyser.fftSize);
        source.connect(analyser);
        autoDetector = true;
        const timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const rms = Math.sqrt(samples.reduce((total, sample) => total + sample * sample, 0) / samples.length);
          const now = performance.now();
          if (detector.sample(rms, now) && capture.state === "recording") {
            speechEndedAt.current = detector.lastSpeech();
            voiceTiming("end_of_speech", now - speechEndedAt.current);
            capture.stop();
          }
        }, 70);
        stopDetection.current = () => {
          clearInterval(timer);
          source.disconnect();
          stopDetection.current = null;
        };
      }
      recordingTimer.current = setTimeout(() => { if (capture.state === "recording") capture.stop(); }, 29_000);
      setAutoListening(autoDetector);
      setState("Listening");
    } catch (error) {
      stream.current?.getTracks().forEach((track) => track.stop());
      const denied = error instanceof DOMException && error.name === "NotAllowedError";
      handsFree.current = false;
      if (alive.current && !cancelCapture.current) fail(new Error(denied ?
        "Microphone access was denied. You can enable it in your browser or type your response." :
        "The microphone could not start. Check your device or type your response."));
    }
  }

  function cancelRecording() {
    cancelCapture.current = true;
    handsFree.current = false;
    stopDetection.current?.();
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    if (recordingTimer.current) clearTimeout(recordingTimer.current);
    setState(review ? "Reviewing extracted observations" : waiting);
  }

  function stopVoice() {
    voicePaused.current = true;
    handsFree.current = false;
    if (state === "Listening" || state === "Requesting microphone permission") cancelRecording();
    silence();
  }

  async function send(next = session, response = text, fromVoice = transcribed) {
    if (!next || !response.trim()) return;
    if (voiceCommand(response) === "finish") {
      await finish(next);
      return;
    }
    silence();
    setMessage("");
    setState("Thinking");
    try {
      const updated = await (await api(`conversations/${next.id}/turns`, "POST",
        { text: response, source: fromVoice ? "reviewed_transcript" : "typed" })).json() as Checkin;
      setSession(updated);
      setText("");
      setTranscribed(false);
      setState("Awaiting response");
      const last = updated.turns.at(-1);
      if (last?.step === "review") await finish(updated);
      else if (last) void play(updated, last);
    } catch (error) {
      fail(error);
    }
  }

  async function finish(current = session) {
    if (!current) return;
    stopVoice();
    setMessage("");
    setState("Thinking");
    try {
      const next = await (await api(`conversations/${current.id}/finish`)).json() as Checkin;
      setSession(next);
      updateReview(next.observations);
      setState("Reviewing extracted observations");
    } catch (error) {
      fail(error);
    }
  }

  async function confirm(current = session, observations = review) {
    if (!current || !observations?.length) return;
    handsFree.current = false;
    cancelRecording();
    silence();
    setMessage("");
    setState("Saving");
    try {
      const result = await (await api(`drafts/${current.id}/confirm`, "POST",
        { version: current.version, observations })).json() as { observations: Observation[]; confirmed_at?: string };
      const saved = Array.isArray(result) ? result[0] : result;
      setConfirmed(saved.observations);
      setConfirmedAt(saved.confirmed_at ?? null);
      window.dispatchEvent(new Event("hercircle:health-changed"));
      updateReview(null);
      setSession(null);
      setText("");
      cachedAudio.current = null;
      setState("Completed");
    } catch (error) {
      fail(error);
    }
  }

  async function discard() {
    if (!session) return;
    handsFree.current = false;
    cancelRecording();
    silence();
    setMessage("");
    setState("Saving");
    try {
      await api(`drafts/${session.id}/discard`);
      setSession(null);
      updateReview(null);
      setText("");
      cachedAudio.current = null;
      setState("Ready");
      setMessage("Check-in discarded.");
    } catch (error) {
      fail(error);
    }
  }

  function updateReview(items: Observation[] | null) {
    setReview(items);
  }

  function change(index: number, patch: Partial<Observation>) {
    updateReview(review?.map((item, offset) => offset === index ? { ...item, ...patch } : item) ?? null);
  }

  const last = session?.turns.at(-1);
  const listening = state === "Listening";
  const speaking = state === "Speaking";
  const motion = listening ? "listening" : speaking ? "speaking" : locked ? "working" : "idle";
  const orbLabel = !session ? "Start check-in" : listening ? "Stop recording" : speaking ? "Stop playback" : "Record response";
  const orbAction = !session ? start : listening ? (autoListening ? stopVoice : () => stopCapture.current?.()) : speaking
    ? stopVoice : () => { voicePaused.current = false; void record(); };
  const orbDisabled = !session ? locked || !consents.conversational_ai
    : (!listening && locked) || (!speaking && !consents.voice_processing);
  const orbHint = !session ? (consents.conversational_ai ? "Tap to start your check-in" : "Enable AI processing to begin")
    : listening ? (autoListening ? "Pause to send. Say “I’m done” to review, or tap to stop voice." : "Tap to stop and review your transcript")
      : speaking ? "Tap to stop playback"
        : locked ? "" : consents.voice_processing ? "Tap to speak, or type below" : "Enable audio to speak, or type below";
  const OrbIcon = listening || speaking ? Square : session ? Mic : AudioLines;
  return (
    <Container className={`mx-auto grid w-full gap-3 ${embedded ? "" : "max-w-5xl px-5 py-7"}`}>
      <div className="min-w-0 space-y-4">
        <div className="rounded-[1.75rem] bg-lavender p-6 text-center sm:p-8">
          <Heading className="font-display text-4xl">Voice check-in</Heading>
          <p className="mx-auto mt-2 max-w-md text-xs text-muted">AI companion · For non-emergency check-ins</p>
          {!review && !confirmed && (
            <button type="button" className="voice-orb mx-auto mt-7" data-motion={motion}
              aria-label={orbLabel} aria-describedby="voice-orb-hint" disabled={orbDisabled} onClick={orbAction}>
              <span className="voice-orb-surface" aria-hidden="true" />
              <OrbIcon size={30} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
          <label className="mx-auto mt-4 flex w-fit flex-wrap items-center justify-center gap-2 text-sm">
            Reply voice
            <select className="min-h-11 rounded-xl border border-line bg-panel px-3" value={speechMode}
              onChange={(event) => setSpeechMode(event.target.value)}>
              <option value="natural">Natural voice</option>
              <option value="device">Device voice</option>
            </select>
          </label>
          <p role="status" className="mt-4 font-semibold text-primary">{state}</p>
          {!review && !confirmed && <p id="voice-orb-hint" className="mt-1 min-h-5 text-sm text-muted">{orbHint}</p>}
        </div>
        {message && <p role="alert" className="rounded-xl border border-line bg-panel p-4 text-error">{message}</p>}
        {confirmed && <Card><h2 className="font-display text-2xl">Check-in saved</h2>
          {confirmedAt && <p className="mt-1 text-sm text-muted">Saved <time dateTime={confirmedAt}>
            {new Date(confirmedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </time></p>}
          <ul className="my-3 list-disc pl-5">{confirmed.map((item, index) => <li key={index}>
            {item.label} · {item.presence} · {item.timing}
            {item.severity !== null && item.severity_scale === "0-10" ? ` · ${item.severity}/10` : ""}
          </li>)}</ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => { setConfirmed(null); setConfirmedAt(null); setState("Ready"); }}>New check-in</Button>
            <a className="inline-flex min-h-12 items-center text-sm font-semibold text-primary underline"
              href={embedded ? "#recent-checkins" : "/patient#recent-checkins"}>View saved check-ins</a>
          </div>
        </Card>}
        {session && !review && <Card className="space-y-4">
          <h2 className="font-display text-2xl">Conversation transcript</h2>
          <ol className="space-y-4" aria-label="Conversation transcript">{session.turns.map((turn) => (
            <li key={turn.id} className="space-y-2 break-words">
              {turn.text && <p className="rounded-xl border border-line p-3"><b>You</b> {turn.text}</p>}
              <p className="rounded-xl bg-lavender p-3"><b>HerCircle AI</b> {turn.reply}</p>
            </li>
          ))}</ol>
          <div className="flex flex-wrap gap-2">
            <Button {...primary} onClick={stopVoice}>Stop voice</Button>
            <Button {...primary} onClick={() => { mutedRef.current = !muted; setMuted(!muted); if (!muted) silence(); }} aria-pressed={muted}>
              {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}Mute
            </Button>
            {last && <Button {...primary} disabled={locked || muted || !consents.voice_processing}
              onClick={() => play(session, last, true)}>Replay AI reply</Button>}
            {last && <Button {...primary} disabled={locked || muted || !consents.voice_processing}
              onClick={() => deviceSpeech(voiceFallback ?? last)}>Use device voice</Button>}
          </div>
          <label className="grid gap-2 font-semibold" htmlFor="patient-response">{transcribed ? "Review your transcript" : "Type your response"}
            <textarea id="patient-response" className="min-h-24 w-full rounded-xl border border-line bg-background p-3 font-normal"
              maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} disabled={locked} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => send()} disabled={locked || !text.trim()}>Send response</Button>
            <Button {...primary} onClick={() => finish()} disabled={locked}>Finish and review</Button>
            <Button {...primary} onClick={discard} disabled={locked}>Discard check-in</Button>
          </div>
        </Card>}
        {review && <Card className="space-y-4">
          <h2 className="font-display text-2xl">Review observations</h2>
          <p className="text-muted">Correct, remove or add observations before saving. Use the save control when you’re ready. Blank details stay unknown.</p>
          {review.map((item, index) => (
            <fieldset key={index} disabled={locked && !listening} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
              <legend className="px-2 font-semibold">Observation {index + 1}</legend>
              <label>Observation<input value={item.label} maxLength={100} onChange={(e) => change(index, { label: e.target.value })} /></label>
              <label>Category<select className={selectClass} value={item.category} onChange={(e) => change(index, { category: e.target.value })}>
                {categories.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
              </select></label>
              <label>Presence<select className={selectClass} value={item.presence} onChange={(e) => change(index, { presence: e.target.value })}>
                {["unknown", "present", "absent"].map((value) => <option key={value}>{value}</option>)}
              </select></label>
              <label>Timing<select className={selectClass} value={item.timing} onChange={(e) => change(index, { timing: e.target.value })}>
                {["unknown", "current", "historical"].map((value) => <option key={value}>{value}</option>)}
              </select></label>
              <label>Severity (0–10)<input type="number" min={0} max={10} value={item.severity ?? ""} placeholder="Not recorded"
                onChange={(e) => {
                  const value = e.target.valueAsNumber;
                  if (e.target.value === "" || (Number.isInteger(value) && value >= 0 && value <= 10)) {
                    change(index, { severity: e.target.value === "" ? null : value,
                      severity_scale: e.target.value === "" ? null : "0-10" });
                  }
                }} /></label>
              {(["frequency", "duration", "onset", "details"] as const).map((field) => (
                <label key={field} className="capitalize">{field.replace("_", " ")}<input
                  maxLength={field === "details" ? 500 : 120} value={item[field] ?? ""}
                  onChange={(e) => change(index, { [field]: e.target.value || null })} /></label>
              ))}
              {item.evidence && <blockquote className="break-words text-sm text-muted sm:col-span-2">From your check-in: “{item.evidence}”</blockquote>}
              <Button {...primary} onClick={() => updateReview(review.filter((_, offset) => offset !== index))}>Remove observation</Button>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button {...primary} disabled={(locked && !listening) || review.length >= 24} onClick={() => updateReview([...review, { ...empty }])}>Add observation</Button>
            <Button onClick={() => confirm()} disabled={(locked && !listening) || !review.length || review.some((item) => !item.label.trim())}>Confirm and save</Button>
            <Button {...primary} onClick={discard} disabled={locked && !listening}>Discard check-in</Button>
          </div>
        </Card>}
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-md px-2 py-2 font-medium text-primary">
          {consents.conversational_ai && consents.voice_processing ? "Voice settings" : "Set up voice"}
        </summary>
        <Card className="mt-2 max-w-xl space-y-3">
          <p className="text-sm text-muted">Use fictional information only. HerCircle does not store recordings. Unconfirmed check-ins expire after 24 hours.</p>
          <label className="flex min-h-12 items-center gap-3 text-sm">
            <input className="size-5 min-h-0 shrink-0 accent-primary" type="checkbox" checked={automatic}
              disabled={Boolean(session) || locked} onChange={(event) => setAutomatic(event.target.checked)} />
            Hands-free voice turns
          </label>
          {consentNames.map((purpose) => <label key={purpose} className="flex min-h-12 items-center gap-3 text-sm">
            <input className="size-5 min-h-0 shrink-0 accent-primary" type="checkbox" checked={Boolean(consents[purpose])}
              disabled={locked} onChange={(event) => setConsent(purpose, event.target.checked)} />
            {labels[purpose]}
          </label>)}
        </Card>
      </details>
    </Container>
  );
}
