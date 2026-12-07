import { expect, it, vi } from "vitest";
import { playPcm } from "../app/patient/check-in/pcm-playback";

it("schedules aligned PCM before EOF and stops queued audio on interruption", async () => {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const cancel = vi.fn();
  const response = new Response(new ReadableStream<Uint8Array>({
    start(controller) { stream = controller; }, cancel,
  }));
  const node = {
    buffer: null, onended: null as null | (() => void),
    connect: vi.fn(), disconnect: vi.fn(),
    start: vi.fn(), stop: vi.fn(() => node.onended?.()),
  };
  const context = {
    currentTime: 0, destination: {},
    createBuffer: (_: number, length: number, rate: number) => ({
      getChannelData: () => new Float32Array(length), duration: length / rate,
    }),
    createBufferSource: () => node,
  } as unknown as AudioContext;

  const controller = new AbortController();
  const onDone = vi.fn();
  const playing = playPcm(response, context, controller.signal, vi.fn(), onDone);
  stream.enqueue(new Uint8Array(1));
  stream.enqueue(new Uint8Array(3839));
  await vi.waitFor(() => expect(node.start).toHaveBeenCalledTimes(1));
  expect(onDone).not.toHaveBeenCalled();
  controller.abort();
  await playing;
  expect(cancel).toHaveBeenCalledOnce();
  expect(node.stop).toHaveBeenCalled();
});
