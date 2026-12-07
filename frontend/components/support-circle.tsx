"use client";

import { useEffect, useRef, useState } from "react";
import { playPcm } from "@/app/patient/check-in/pcm-playback";
import { turnDetector, voiceCommand } from "@/app/patient/check-in/turn-detection";
import { BookOpen, HeartHandshake, MessageCircle, Mic, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const labels = {
  wellbeing: "General wellbeing", mood: "Mood and emotions", sleep: "Sleep and energy",
  physical: "Physical symptoms", menstrual: "Menstrual changes", treatment: "Treatment journey",
  sexual: "Sexual wellbeing · separate consent",
} as const;
type Category = keyof typeof labels;
type Connection = {
  id: string; patient_id: string; recipient_id: string; patient_name: string; supporter_name: string;
  relationship_type: string; state: string; relationship_id: string | null; expires_at: string;
};
type Article = {
  id: string; title: string; category: string; text: string; reading_minutes: number;
  source_url: string; source_checked_on: string; clinical_review: string; related: string[];
};
type Journey = {
  window_start: string; window_end: string; last_observation: string | null; updated_at: string | null;
  themes: { code: string; label: string; meaning?: string }[]; history: { label: string; date: string | null }[];
  improvements: string[]; suggestions: string[]; articles: string[];
};
type Preview = {
  summary: Journey; categories: Category[]; selected: string[];
  candidates: { ref: string; category: Category; label: string; day: string | null }[];
};
type Circle = { actor: string; connections: Connection[]; articles: Article[] };
type Turn = { question: string; answer: string };
function displayName(name: string) {
  return name === "Maya Demo" || name === "Alex Demo" ? name.split(" ")[0] : name;
}

const input = "min-h-11 w-full rounded-xl border border-line bg-panel p-2";

async function call<T>(path: string, method = "GET", body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/checkin/" + path, { method, cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "HerCircle Together could not complete that request.");
  return data;
}

function Wellbeing({ summary }: { summary: Journey }) {
  return <div className="grid gap-3">
    <Card className="grid gap-3">
      <h2 className="font-display text-2xl">Shared wellbeing this week</h2>
      <p className="text-sm text-muted">{summary.window_start} to {summary.window_end}</p>
      {summary.themes.length ? <ul className="flex flex-wrap gap-2">{summary.themes.map((theme) =>
        <li key={theme.code} className="rounded-full bg-lavender px-3 py-1 text-sm text-primary">{theme.label}</li>)}</ul>
        : <p>There are no dated shared observations for this week.</p>}
      {summary.themes.some((theme) => theme.meaning) && <ul className="space-y-1 text-sm text-muted">
        {summary.themes.filter((theme) => theme.meaning).map((theme) => <li key={theme.code}>{theme.meaning}</li>)}
      </ul>}
      <p className="text-sm text-muted">
        Latest dated observation {summary.last_observation ?? "unavailable"}.
        {summary.updated_at && ` Sharing updated ${summary.updated_at.slice(0, 10)}.`}
      </p>
      {summary.improvements.length > 0 && <ul className="list-disc space-y-1 pl-5">
        {summary.improvements.map((line) => <li key={line}>{line}</li>)}
      </ul>}
      {summary.history.length > 0 && <details>
        <summary className="cursor-pointer font-medium">Recent shared observations</summary>
        <ul className="mt-2 grid gap-1">{summary.history.map((item, index) =>
          <li key={index}>{item.label} · {item.date ?? "Date not recorded"}</li>)}</ul>
      </details>}
    </Card>
    <Card className="grid gap-3">
      <h2 className="flex items-center gap-2 font-display text-2xl"><HeartHandshake aria-hidden size={22} /> Ways to offer support</h2>
      <ul className="list-disc space-y-2 pl-5">{summary.suggestions.map((idea) => <li key={idea}>{idea}</li>)}</ul>
      <p className="text-sm text-muted">Ask what feels helpful and respect her answer. A shared observation does not establish its cause.</p>
    </Card>
  </div>;
}

function Sharing({ relationship, recipient }: { relationship: string; recipient: string }) {
  const [record, setRecord] = useState<Preview | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [preview, setPreview] = useState<Journey | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `journey/${relationship}`;

  useEffect(() => {
    const controller = new AbortController();
    call<Preview>(path + "/preview", "GET", undefined, controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      setRecord(next); setCategories(next.categories); setSelected(next.selected.filter((ref) => next.candidates.some((item) => item.ref === ref)));
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [path]);

  async function update(publish: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      const body = { categories, observations: selected };
      if (publish) {
        await call(path + "/consent", "PUT", body);
        const next = await call<Preview>(path + "/preview");
        setRecord(next); setPreview(null); setNotice("Sharing preferences saved.");
      } else {
        setPreview(await call<Journey>(path + "/preview", "POST", body));
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update sharing.");
    } finally { setBusy(false); }
  }

  if (!record) return <Card>{error ? <p role="alert">{error}</p> : <p role="status">Loading sharing options…</p>}</Card>;
  return <Card className="grid gap-3">
    <h2 className="font-display text-2xl">Choose what {recipient} can see</h2>
    <p className="text-sm text-muted">Pick topics for this week’s summary. You can review it before sharing. Future entries need your approval.</p>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Sharing topics">
      {Object.entries(labels).map(([key, label]) => {
        const category = key as Category;
        const on = categories.includes(category);
        const entries = record.candidates.filter((item) => item.category === category);
        return <button key={key} type="button" disabled={busy} aria-pressed={on}
          className="min-h-10 rounded-full border border-line px-3 py-2 text-sm font-medium text-primary aria-pressed:border-primary aria-pressed:bg-lavender"
          onClick={() => {
            setPreview(null); setNotice("");
            setCategories(on ? categories.filter((item) => item !== category) : [...categories, category]);
            setSelected((previous) => on
              ? previous.filter((ref) => !entries.some((item) => item.ref === ref))
              : [...new Set([...previous, ...entries.filter((item) => item.day && item.day >= record.summary.window_start).map((item) => item.ref)])]);
          }}>{on && <span aria-hidden>✓ </span>}{label}</button>;
      })}
    </div>
    {categories.length > 0 && <details className="rounded-xl border border-line px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">Fine-tune entries · {selected.length} selected</summary>
      <div className="mt-2 grid max-h-64 gap-1 overflow-auto">
        {record.candidates.filter((item) => categories.includes(item.category)).map((item) => {
          const included = selected.includes(item.ref);
          return <div key={item.ref} className="flex items-center justify-between gap-2 border-b border-line py-1 text-sm">
            <span>{item.label} · {item.day ?? "Date not recorded"}</span>
            <button type="button" disabled={busy} className="min-h-9 shrink-0 rounded-lg px-2 font-medium text-primary hover:bg-lavender"
              aria-label={`${included ? "Exclude" : "Include"} ${item.label} · ${item.day ?? "Date not recorded"}`}
              onClick={() => {
                setPreview(null); setNotice("");
                setSelected(included ? selected.filter((ref) => ref !== item.ref) : [...selected, item.ref]);
              }}>{included ? "Exclude" : "Include"}</button>
          </div>;
        })}
      </div>
    </details>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={busy} onClick={() => void update(false)}>Preview changes</Button>
      {preview && <Button type="button" disabled={busy} onClick={() => void update(true)}>Save sharing choices</Button>}
    </div>
    {error && <p role="alert" className="text-error">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {preview ? <section aria-label="Proposed shared summary" className="grid gap-2">
      <h3 className="font-semibold">What {recipient} will see</h3>
      <Wellbeing summary={preview} />
    </section> : <details className="rounded-xl border border-line px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">See what’s currently shared</summary>
      <div className="mt-2"><Wellbeing summary={record.summary} /></div>
    </details>}
  </Card>;
}

function Education({ articles, recommended }: { articles: Article[]; recommended: string[] }) {
  const [topic, setTopic] = useState("");
  const [open, setOpen] = useState("");
  const topics = [...new Set(articles.map((item) => item.category))];
  const items = articles.filter((item) => !topic || item.category === topic);
  const current = articles.find((item) => item.id === open);
  return <Card className="grid gap-4" id="support-education">
    <h2 className="flex items-center gap-2 font-display text-2xl"><BookOpen aria-hidden size={22} /> Learn together</h2>
    {recommended.length > 0 && <section aria-label="Recommended reading" className="flex flex-wrap gap-2">
      {recommended.map((id) => {
        const item = articles.find((article) => article.id === id);
        return item && <Button type="button" key={id} onClick={() => setOpen(id)}>{item.title}</Button>;
      })}
    </section>}
    <label>Choose a topic<select className={input} value={topic} onChange={(event) => {
      setTopic(event.target.value); setOpen("");
    }}><option value="">All topics</option>{topics.map((item) => <option key={item}>{item}</option>)}</select></label>
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => <button type="button" key={item.id} aria-pressed={open === item.id}
        className="grid min-h-16 gap-1 rounded-xl border border-line p-3 text-left hover:bg-lavender" onClick={() => setOpen(item.id)}>
        <span className="font-semibold">{item.title}</span><span className="text-sm text-muted">{item.category} · {item.reading_minutes} min</span>
      </button>)}
    </div>
    {current && <article className="grid gap-2 rounded-xl bg-lavender p-4" aria-label={current.title}>
      <h3 className="font-display text-xl">{current.title}</h3><p>{current.text}</p>
      <a className="w-fit text-primary underline" href={current.source_url} target="_blank" rel="noreferrer">Read the clinical or public-health source</a>
      <p className="text-sm text-muted">Source checked {current.source_checked_on}. Clinical review {current.clinical_review.toLowerCase()}.</p>
      <div className="flex flex-wrap gap-2">{current.related.map((id) => {
        const related = articles.find((item) => item.id === id);
        return related && <Button type="button" key={id} onClick={() => setOpen(id)}>{related.title}</Button>;
      })}</div>
    </article>}
  </Card>;
}

function SupporterSummary({ relationship, articles }: { relationship: string; articles: Article[] }) {
  const [summary, setSummary] = useState<Journey | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `journey/${relationship}`;
  useEffect(() => {
    const controller = new AbortController();
    call<Journey>(path + "/summary", "GET", undefined, controller.signal).then(setSummary)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [path]);

  return <>
    {error && <p role="alert" className="text-error">{error}</p>}
    {summary && <>
      <Wellbeing summary={summary} />
      {summary.themes.length > 0 && <Button type="button" disabled={busy} className="w-fit" onClick={async () => {
        setBusy(true); setError("");
        try { setSummary(await call<Journey>(path + "/suggestions", "POST")); }
        catch (failure) { setSummary(null); setError(failure instanceof Error ? failure.message : "Could not update support ideas."); }
        finally { setBusy(false); }
      }}><Sparkles aria-hidden size={17} /> Tailor support ideas</Button>}
    </>}
    {!summary && !error && <p role="status">Loading shared wellbeing…</p>}
    <Education articles={articles} recommended={summary?.articles ?? ["fundamentals", "communication"]} />
  </>;
}

export function SupportCircle({ patient, firstName }: { patient?: boolean; firstName?: string }) {
  const [data, setData] = useState<Circle | null>(null);
  const [person, setPerson] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    call<Circle>("journey", "GET", undefined, controller.signal).then(setData).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, []);
  async function mutate(path: string, body?: object) {
    setBusy(true); setError("");
    try {
      await call(path, "POST", body);
      setData(await call<Circle>("journey"));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update this connection.");
    } finally { setBusy(false); }
  }

  if (!data) return <Card>{error ? <p role="alert">{error}</p> : <p role="status">Loading your support circle…</p>}</Card>;
  const connections = data.connections.filter((item) => patient ? item.patient_id === data.actor : item.recipient_id === data.actor);
  const accepted = connections.filter((item) => item.state === "accepted" && item.relationship_id);
  const current = accepted.find((item) => item.relationship_id === person) ?? accepted[0];

  return <div className="grid min-w-0 gap-4">
    {!patient && <SupporterChat firstName={firstName} embedded />}
    {error && <p role="alert" className="text-error">{error}</p>}
    <Card className="grid gap-3">
      <h2 className="font-display text-2xl">{patient ? "People you trust" : "Your connections"}</h2>
      <p className="text-sm text-muted">{patient ? "You decide what each person can see. You can use HerCircle independently."
        : "Only individually approved observations can appear here. Private notes, voice recordings and conversations stay private."}</p>
      {patient && <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer font-medium">Invite someone</summary>
        <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void mutate("support/invite", { email: form.get("email"), relationship_type: form.get("relationship") });
      }}>
        <label>Support person’s email<input className={input} type="email" name="email" required /></label>
        <label>Relationship<select className={input} name="relationship">
          {["partner", "spouse", "child", "sibling", "relative", "friend", "other"].map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <Button disabled={busy}>Invite</Button>
      </form></details>}
      {connections.length === 0 && <p>No people connected yet.</p>}
      {connections.map((item) => <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3" key={item.id}>
        <p className="break-words">{displayName(patient ? item.supporter_name : item.patient_name)} · {item.relationship_type} · {item.state}</p>
        {!patient && item.state === "pending" && <>
          <Button disabled={busy} onClick={() => void mutate(`support/invitations/${item.id}/accept_invite`)}>Accept invitation</Button>
          <Button disabled={busy} onClick={() => void mutate(`support/invitations/${item.id}/decline_invite`)}>Decline invitation</Button>
        </>}
        {patient && ["pending", "accepted"].includes(item.state) && <Button disabled={busy}
          onClick={() => void mutate(`support/invitations/${item.id}/revoke`)}>Revoke access</Button>}
      </div>)}
      {accepted.length > 0 && <label>{patient ? "Manage sharing with" : "Show shared wellbeing from"}
        <select className={input} value={current?.relationship_id ?? ""} onChange={(event) => setPerson(event.target.value)}>
          {accepted.map((item) => <option key={item.id} value={item.relationship_id ?? ""}>
            {displayName(patient ? item.supporter_name : item.patient_name)}</option>)}
        </select>
      </label>}
    </Card>
    {patient && current?.relationship_id && <Sharing key={current.relationship_id} relationship={current.relationship_id} recipient={displayName(current.supporter_name)} />}
    {!patient && (current?.relationship_id ? <SupporterSummary key={current.relationship_id} relationship={current.relationship_id} articles={data.articles} />
      : <Education articles={data.articles} recommended={["fundamentals", "communication", "practical"]} />)}
  </div>;
}

export function SupporterChat({ firstName, embedded = false }: { firstName?: string; embedded?: boolean }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [clear, setClear] = useState(false);
  const [mode, setMode] = useState<"voice" | "text">(embedded ? "voice" : "text");
  const [voice, setVoice] = useState<"idle" | "starting" | "listening" | "thinking" | "speaking">("idle");
  const callRef = useRef<AbortController | null>(null);
  const transcriptRef = useRef<HTMLOListElement | null>(null);
  const followTail = useRef(true);
  const microphone = useRef<{ stream: MediaStream; context: AudioContext | null } | null>(null);

  function endVoice() {
    callRef.current?.abort();
    callRef.current = null;
    microphone.current?.stream.getTracks().forEach((track) => track.stop());
    void microphone.current?.context?.close().catch(() => undefined);
    microphone.current = null;
  }

  useEffect(() => () => endVoice(), []);
  useEffect(() => {
    const list = transcriptRef.current;
    if (list && followTail.current) list.scrollTop = list.scrollHeight;
  }, [turns, mode]);

  function stopVoice() {
    endVoice();
    setVoice("idle");
  }

  async function readReply(context: AudioContext, signal: AbortSignal, revision?: string) {
    const pcm = "audio/x-hercircle-pcm";
    const response = await fetch(`/api/checkin/journey/chat/${revision ? "speech" : "greeting"}`, {
      method: "POST", signal, headers: { Accept: pcm, "Content-Type": "application/json" },
      body: revision ? JSON.stringify({ revision }) : undefined,
    });
    if (!response.ok) throw new Error("The voice reply could not play. You can read it below.");
    if (response.headers.get("content-type") === pcm) {
      await playPcm(response, context, signal, () => undefined, () => undefined);
      return;
    }
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (signal.aborted) return;
    await new Promise<void>((resolve) => {
      const source = context.createBufferSource();
      const stop = () => source.stop();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        signal.removeEventListener("abort", stop);
        source.disconnect();
        resolve();
      };
      signal.addEventListener("abort", stop, { once: true });
      source.start();
    });
  }

  function capture(stream: MediaStream, context: AudioContext, mime: string, signal: AbortSignal) {
    return new Promise<Blob | null>((resolve, reject) => {
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const detector = turnDetector(false, 1550);
      const chunks: Blob[] = [];
      const stop = () => { if (recorder.state === "recording") recorder.stop(); };
      const cleanup = () => {
        clearInterval(timer);
        clearTimeout(limit);
        signal.removeEventListener("abort", stop);
        source.disconnect();
      };
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((total, sample) => total + sample * sample, 0) / samples.length);
        if (detector.sample(rms, performance.now())) stop();
      }, 70);
      const limit = setTimeout(stop, 29000);
      signal.addEventListener("abort", stop, { once: true });
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        cleanup();
        resolve(!signal.aborted && detector.heardSpeech() && chunks.length ? new Blob(chunks, { type: mime }) : null);
      };
      recorder.onerror = () => { cleanup(); reject(new Error("Microphone recording stopped unexpectedly.")); };
      try { recorder.start(); } catch (failure) { cleanup(); reject(failure); }
    });
  }

  async function startVoice() {
    const mime = typeof MediaRecorder !== "undefined" && ["audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mime || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setError("Voice is unavailable in this browser. You can type below.");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    callRef.current = controller;
    setError("");
    followTail.current = true;
    setTurns([]);
    setVoice("starting");
    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      await context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      microphone.current = { stream, context };
      setVoice("speaking");
      try {
        await readReply(context, signal);
      } catch {
        if (!signal.aborted) setError("The greeting couldn’t play. The mic is still ready.");
      }
      while (!signal.aborted) {
        setVoice("listening");
        const rec = await capture(stream, context, mime, signal);
        if (!rec || signal.aborted) break;
        setVoice("thinking");
        const body = new FormData();
        body.append("audio", rec, mime === "audio/webm" ? "question.webm" : "question.m4a");
        const response = await fetch("/api/checkin/journey/transcription", { method: "POST", body, signal });
        if (!response.ok) throw new Error("I couldn't transcribe that. Try again or type below.");
        const result: { text: string } = await response.json();
        if (signal.aborted) break;
        const question = result.text.trim();
        if (!question) continue;
        setTurns((current) => [...current, { question, answer: "" }]);
        if (voiceCommand(question) === "finish") break;
        const chat = await call<{ turns: Turn[]; revision: string }>("journey/chat", "POST", { text: question }, signal);
        if (signal.aborted) break;
        const reply = chat.turns.at(-1)?.answer;
        if (reply) setTurns((current) => [...current.slice(0, -1), { question, answer: reply }]);
        if (reply) {
          setVoice("speaking");
          await readReply(context, signal, chat.revision);
        }
      }
    } catch (failure) {
      if (!signal.aborted) setError(failure instanceof Error ? failure.message : "Voice is unavailable. You can type below.");
    } finally {
      if (callRef.current === controller) stopVoice();
      if (context && context.state !== "closed") void context.close().catch(() => undefined);
    }
  }

  async function update(remove: boolean) {
    setBusy(true); setError("");
    try {
      if (remove) {
        await call("journey/chat", "DELETE"); setTurns([]); setClear(false);
      } else {
        const result = await call<{ turns: Turn[] }>("journey/chat", "POST", { text });
        const reply = result.turns.at(-1);
        if (reply) setTurns((current) => [...current, reply]);
        setText("");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update chat.");
    } finally { setBusy(false); }
  }

  const voiceLabel = {
    idle: "Start voice conversation", starting: "Getting microphone access…", listening: "Listening…",
    thinking: "Thinking…", speaking: "HerCircle is speaking…",
  }[voice];
  const transcript = <section className="grid gap-2" aria-labelledby="supporter-transcript">
    <h3 id="supporter-transcript" className="font-display text-xl">Conversation transcript</h3>
    <ol ref={transcriptRef} aria-label="Your conversation" aria-live="polite" aria-relevant="additions text"
      tabIndex={0} className="grid max-h-64 gap-2 overflow-y-auto overscroll-contain rounded-xl border border-line bg-background p-3 focus-visible:outline-primary sm:max-h-80"
      onScroll={(event) => {
        const list = event.currentTarget;
        followTail.current = list.scrollHeight - list.scrollTop - list.clientHeight < 32;
      }}>
      {turns.length === 0 && <li className="text-sm text-muted">This conversation’s transcript will appear here.</li>}
      {turns.map((turn, index) => <li key={index} className="grid gap-2 break-words">
        <p className="rounded-xl bg-lavender p-3"><strong>You</strong> · {turn.question}</p>
        {turn.answer && <p className="rounded-xl border border-line bg-panel p-3"><strong>HerCircle</strong> · {turn.answer}</p>}
      </li>)}
    </ol>
  </section>;

  return <Card className="grid gap-4 overflow-hidden">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-1">
        {embedded && <h2 className="font-display text-3xl">{firstName ? `Talk with HerCircle, ${firstName}` : "Talk with HerCircle"}</h2>}
        <p className="max-w-lg text-sm text-muted">Talk through what’s on your mind or ask for ideas on how to help.</p>
      </div>
      <div role="group" aria-label="Conversation mode" className="flex gap-1 rounded-xl border border-line bg-background p-1">
        {([["voice", "Talk", Mic], ["text", "Type", MessageCircle]] as const).map(([value, label, Icon]) =>
          <button type="button" key={value} aria-pressed={mode === value}
            className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-primary aria-pressed:bg-lavender"
            onClick={() => {
              if (mode === value) return;
              if (voice !== "idle") stopVoice();
              followTail.current = true;
              setMode(value);
            }}><Icon size={16} aria-hidden />{label}</button>)}
      </div>
    </header>
    {mode === "voice" && <section className="grid justify-items-center gap-3 rounded-2xl bg-lavender px-4 py-5 text-center sm:px-8">
      <button type="button" className="voice-orb" data-motion={voice === "idle" ? "idle" : voice === "listening" ? "listening" : voice === "speaking" ? "speaking" : "working"}
        aria-label={voice === "idle" ? voiceLabel : "Stop voice"} disabled={busy}
        onClick={() => voice === "idle" ? void startVoice() : stopVoice()}>
        <span className="voice-orb-surface" aria-hidden="true" />{voice === "idle" ? <Mic aria-hidden /> : <Square aria-hidden />}
      </button>
      <p role="status" className="text-sm font-semibold text-primary">{voiceLabel}</p>
      {voice === "idle" ? <p className="text-xs text-muted">Tap to talk. Pause when you’re ready for a reply.</p>
        : <button type="button" onClick={stopVoice} className="min-h-10 rounded-xl border border-primary px-4 text-sm font-semibold text-primary">End conversation</button>}
    </section>}
    {error && <p role="alert" className="text-error">{error}</p>}
    {transcript}
    {mode === "text" && <div className="grid gap-3">
      <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); if (voice === "idle") void update(false); }}>
        <label className="grid gap-1 text-sm font-medium">Your message<textarea className={input} placeholder="What’s on your mind?" maxLength={1600} required value={text} onChange={(event) => setText(event.target.value)} /></label>
        <Button className="w-fit" disabled={busy || voice !== "idle" || text.trim().length < 2}>Send</Button>
      </form>
    </div>}
    <footer className="grid gap-2 border-t border-line pt-3">
      <p className="text-xs text-muted">Only your account can see this conversation. Recordings are used for transcription and aren’t added to chat.</p>
      <button className="min-h-10 w-fit text-sm text-muted underline" type="button"
        disabled={busy || voice !== "idle"} onClick={() => setClear(!clear)}>Delete history</button>
      {clear && <Button className="w-fit" type="button" disabled={busy || voice !== "idle"} onClick={() => void update(true)}>Confirm deletion</Button>}
    </footer>
  </Card>;
}
