"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Prompts = Record<string, { text: string; version: string; sha256: string }>;
type Result = { output: { text?: string }; model: string; usage: object | null; latency_ms: number; sha256: string; version: string };

export function Playground() {
  const [key, setKey] = useState("");
  const [prompts, setPrompts] = useState<Prompts | null>(null);
  const [prompt, setPrompt] = useState("");
  const [override, setOverride] = useState("");
  const [text, setText] = useState("");
  const [history, setHistory] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [fictional, setFictional] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef("");

  useEffect(() => () => {
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  async function call(action: string, body?: object) {
    const response = await fetch(`/api/developer/${action}`, {
      method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined,
      headers: { "x-developer-key": key, "Content-Type": "application/json" },
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error?.message ?? "Developer access or the local service is unavailable.");
    }
    return response;
  }

  async function runTask(task: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Request failed.");
    } finally {
      setPending(false);
    }
  }

  async function unlock() {
    const data = await (await call("prompts")).json() as Prompts;
    const first = Object.keys(data)[0];
    setPrompts(data);
    setPrompt(first);
    setOverride(data[first].text);
  }

  async function submit() {
    setResult(null);
    setResult(await (await call("run", { prompt, override, text, history })).json());
  }

  async function speak() {
    if (!result?.output.text) return;
    const body = await (await call("speech", { prompt, text: result.output.text })).blob();
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(body);
    audio.current = new Audio(url.current);
    await audio.current.play();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-5 py-10">
      <h1 className="font-display text-4xl">Prompt playground</h1>
      <p className="text-muted">Local development. Use fictional inputs. Overrides apply to the current run only.</p>
      {error && <p role="alert" className="text-error">{error}</p>}
      {!prompts ? <Card className="space-y-3">
        <label>Developer access key<input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} /></label>
        <Button disabled={!key || pending} onClick={() => runTask(unlock)}>Unlock playground</Button>
      </Card> : <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <label className="grid gap-1">Prompt<select aria-label="Prompt" className="min-h-12 rounded-xl border border-line px-3"
            value={prompt} onChange={(e) => { setPrompt(e.target.value); setOverride(prompts[e.target.value].text); }}>
            {Object.keys(prompts).map((name) => <option key={name}>{name}</option>)}
          </select></label>
          <label className="grid gap-1">Temporary system prompt<textarea rows={8} maxLength={5000}
            className="rounded-xl border border-line bg-background p-3" value={override} onChange={(e) => setOverride(e.target.value)} /></label>
          <label className="grid gap-1">Fictional patient input<textarea rows={3} maxLength={1500}
            className="rounded-xl border border-line bg-background p-3" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label className="grid gap-1">Optional fictional conversation history<textarea rows={3} maxLength={1500}
            className="rounded-xl border border-line bg-background p-3" value={history} onChange={(e) => setHistory(e.target.value)} /></label>
          <label className="flex items-center gap-2"><input className="size-5 min-h-0" type="checkbox" checked={fictional}
            onChange={(e) => setFictional(e.target.checked)} />All inputs are fictional</label>
          <Button disabled={pending || !fictional || !text.trim()} onClick={() => runTask(submit)}>{pending ? "Running…" : "Run test"}</Button>
        </Card>
        <Card className="min-w-0 space-y-3">
          <h2 className="font-display text-2xl">Model response</h2>
          {result && <>
            <p className="break-all text-sm">{result.model} · {result.latency_ms} ms · v{result.version} · {result.sha256.slice(0, 16)}</p>
            {result.output.text && <p>{result.output.text}</p>}
            <pre className="overflow-auto rounded-xl bg-lavender p-3 text-xs">{JSON.stringify(result, null, 2)}</pre>
            {result.output.text && <Button disabled={pending} onClick={() => runTask(speak)}>Play response</Button>}
          </>}
        </Card>
      </div>}
    </main>
  );
}
