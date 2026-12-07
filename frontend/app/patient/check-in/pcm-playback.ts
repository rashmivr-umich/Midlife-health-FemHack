const SAMPLE_RATE = 24000;
const BLOCK_BYTES = 3840; // 80 ms of mono PCM16.

export async function playPcm(response: Response, context: AudioContext, signal: AbortSignal,
  onStart: () => void, onReceived: () => void) {
  if (!response.body) throw new Error("Audio stream is empty.");
  const reader = response.body.getReader();
  const sources = new Set<AudioBufferSourceNode>();
  let next = 0;
  let finished = false;
  let latest: Promise<void> | undefined;
  let startup: ReturnType<typeof setTimeout> | undefined;
  let queued = new Uint8Array(0);
  const stop = () => {
    if (startup) clearTimeout(startup);
    void reader.cancel().catch(() => undefined);
    for (const source of sources) source.stop();
  };
  signal.addEventListener("abort", stop, { once: true });

  function schedule(bytes: Uint8Array) {
    const buffer = context.createBuffer(1, bytes.byteLength / 2, SAMPLE_RATE);
    const output = buffer.getChannelData(0);
    const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < output.length; i++) output[i] = input.getInt16(i * 2, true) / 32768;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    sources.add(source);
    const first = !latest;
    const when = Math.max(next, context.currentTime + (first ? 0.035 : 0.008));
    next = when + buffer.duration;
    latest = new Promise<void>((resolve) => {
      source.onended = () => { sources.delete(source); source.disconnect(); resolve(); };
    });
    source.start(when);
    if (first) startup = setTimeout(() => { if (!signal.aborted) onStart(); }, (when - context.currentTime) * 1000);
  }

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (signal.aborted) return;
      if (done) break;
      const joined = new Uint8Array(queued.length + value.length);
      joined.set(queued);
      joined.set(value, queued.length);
      let offset = 0;
      while (joined.length - offset >= BLOCK_BYTES) {
        schedule(joined.subarray(offset, offset + BLOCK_BYTES));
        offset += BLOCK_BYTES;
      }
      queued = joined.slice(offset);
    }
    if (signal.aborted) return;
    if (queued.length % 2) throw new Error("Audio stream was truncated.");
    if (queued.length) schedule(queued);
    if (!latest) throw new Error("Audio stream is empty.");
    onReceived();
    await latest;
    finished = true;
  } finally {
    if (!finished) stop();
    signal.removeEventListener("abort", stop);
    reader.releaseLock();
  }
}
