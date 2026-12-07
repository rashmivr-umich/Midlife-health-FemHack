// Live check-in (#/start, from "Start" on Home). Talks to Snehal's voice backend through our dev bridge.
// She taps to talk (it stops on its own after a pause) or types. Each of her lines appears as soon as
// it's transcribed, then Sol's reply. "Finish" (or saying "I'm done") pulls out what she mentioned:
// topics appear one by one, she can rate any that have no rating yet, and "Save check-in" adds it to
// her history. Her backend only extracts at the end, so topics can't appear during the call yet.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@coinbase/cds-web/buttons/Button';
import { IconButton } from '@coinbase/cds-web/buttons/IconButton';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Pressable } from '@coinbase/cds-web/system/Pressable';
import { Text } from '@coinbase/cds-web/typography/Text';
import { useReducedMotion } from 'framer-motion';
import { AccentDot, Label } from '../brand/Label';
import { Serif } from '../brand/Serif';
import { colors, fonts } from '../brand/tokens';
import { HerBubble, PendingBubble, SolBubble } from '../components/ChatBubbles';
import { FadeIn } from '../components/FadeIn';
import type { Bother, TopicCode } from '../data/types';
import { botherWords, capitalize, topicLabel } from '../lib/labels';
import { addLiveCheckIn } from '../lib/liveCheckIns';
import { isFinishCommand, MicError, startRecording, type Recording } from '../lib/recorder';
import {
  finishConversation,
  replyAudio,
  sendTurn,
  SPEAK_REPLIES,
  startConversation,
  transcribe,
  voiceStatus,
  VoiceError,
} from '../services/voice';
import { applyTappedRatings, toCheckIn, type Adapted } from '../services/voiceAdapter';
import type { VoiceCheckin } from '../services/voiceTypes';

type Phase =
  | 'checking'
  | 'unavailable'
  | 'starting'
  | 'ready'
  | 'recording'
  | 'transcribing'
  | 'thinking'
  | 'finishing'
  | 'review';

type Rated = TopicCode | 'D1';
const ratingLabel = (code: Rated) => (code === 'D1' ? 'Getting in the way of your days' : topicLabel[code]);

const message = (e: unknown) =>
  e instanceof VoiceError || e instanceof MicError ? e.message : 'Something went wrong. Try again, or type instead.';

export function LiveCheckIn({ onExit, onSaved }: { onExit: () => void; onSaved: (id: string) => void }) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [reason, setReason] = useState<string | null>(null);
  const [row, setRow] = useState<VoiceCheckin | null>(null);
  const [heard, setHeard] = useState<string | null>(null); // her latest line, before Sol answers
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState<Adapted | null>(null);
  const [taps, setTaps] = useState<Partial<Record<Rated, Bother>>>({});

  const rowRef = useRef<VoiceCheckin | null>(null);
  const recording = useRef<Recording | null>(null);
  const startedAt = useRef(0);
  const began = useRef(false); // React dev mode runs effects twice; start only one conversation
  const endRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const keep = (next: VoiceCheckin) => {
    rowRef.current = next;
    setRow(next);
  };

  // Connect and get Sol's opening line
  useEffect(() => {
    if (began.current) return;
    began.current = true;
    (async () => {
      const status = await voiceStatus();
      if (!status.ready) {
        setReason(status.reason);
        setPhase('unavailable');
        return;
      }
      setPhase('starting');
      try {
        keep(await startConversation());
        startedAt.current = Date.now();
        setPhase('ready');
      } catch (e) {
        setReason(message(e));
        setPhase('unavailable');
      }
    })();
  }, []);

  useEffect(() => () => recording.current?.cancel(), []);

  // Keep the newest line in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' });
  }, [row, heard, phase, reduce]);

  const speak = useCallback(async (next: VoiceCheckin) => {
    if (!SPEAK_REPLIES) return;
    const last = next.turns[next.turns.length - 1];
    try {
      const url = URL.createObjectURL(await replyAudio(next.id, last.id));
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      // Sol's words are on screen either way
    }
  }, []);

  const finish = useCallback(async () => {
    const current = rowRef.current;
    if (!current) return;
    setError(null);
    setPhase('finishing');
    try {
      const done = await finishConversation(current.id);
      keep(done);
      setResult(toCheckIn(done, { durationSec: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)) }));
      setPhase('review');
    } catch (e) {
      setError(message(e));
      setPhase('ready');
    }
  }, []);

  const submit = useCallback(
    async (text: string, spoken: boolean) => {
      const current = rowRef.current;
      if (!current) return;
      if (isFinishCommand(text)) return finish();
      setError(null);
      setHeard(text);
      setPhase('thinking');
      try {
        const next = await sendTurn(current.id, text, spoken);
        keep(next);
        setHeard(null);
        setPhase('ready');
        void speak(next);
      } catch (e) {
        setHeard(null);
        setError(message(e));
        setDraft(text); // nothing she said is lost: it's waiting in the text box
        setTyping(true);
        setPhase('ready');
      }
    },
    [finish, speak],
  );

  const talk = async () => {
    if (phase === 'recording') {
      recording.current?.stop();
      return;
    }
    setError(null);
    try {
      recording.current = await startRecording(setLevel);
    } catch (e) {
      setError(message(e));
      setTyping(true);
      return;
    }
    setPhase('recording');
    const audio = await recording.current.done;
    recording.current = null;
    if (!audio) {
      setPhase('ready');
      return;
    }
    setPhase('transcribing');
    try {
      const { text } = await transcribe(audio);
      if (!text.trim()) {
        setError("I didn't catch that. Try again, or type instead.");
        setPhase('ready');
        return;
      }
      await submit(text.trim(), true);
    } catch (e) {
      setError(message(e));
      setPhase('ready');
    }
  };

  const sendTyped = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    void submit(text, false);
  };

  const save = () => {
    if (!result) return;
    const checkIn = applyTappedRatings(result.checkIn, taps);
    addLiveCheckIn(checkIn);
    onSaved(checkIn.id);
  };

  const exit = () => {
    recording.current?.cancel();
    onExit();
  };

  // --- Not connected ---
  if (phase === 'unavailable') {
    return (
      <VStack as="main" gap={3} paddingX={2} paddingTop={2} paddingBottom={6}>
        <HStack>
          <IconButton name="close" accessibilityLabel="Close check-in" variant="secondary" onClick={exit} />
        </HStack>
        <VStack background="bg" borderRadius={600} padding={3} gap={1}>
          <Serif as="h1" font="title2">Live check-in isn't connected right now.</Serif>
          {reason && <Text font="label2" color="fgMuted">{reason}</Text>}
        </VStack>
        <Button variant="secondary" block onClick={exit}>Back</Button>
      </VStack>
    );
  }

  const herTurns = row?.turns.filter((t) => t.text).length ?? 0;
  const busy = phase === 'transcribing' || phase === 'thinking' || phase === 'finishing' || phase === 'starting';
  const hint: Record<Phase, string> = {
    checking: 'Connecting…',
    starting: 'Connecting…',
    unavailable: '',
    ready: herTurns ? 'Tap to talk again' : 'Tap to talk',
    recording: "Listening… I'll stop when you pause",
    transcribing: 'Writing down what you said…',
    thinking: 'Sol is thinking…',
    finishing: 'Pulling out what you mentioned…',
    review: '',
  };

  return (
    <VStack as="main" gap={0} style={{ minHeight: '100dvh' }}>
      {/* Header */}
      <HStack gap={1.5} alignItems="center" paddingX={2} paddingTop={2} paddingBottom={1}>
        <IconButton name="close" accessibilityLabel="Close check-in" variant="secondary" onClick={exit} />
        <VStack gap={0} flexGrow={1}>
          <Text as="h1" font="headline">Check-in</Text>
          <HStack gap={0.5} alignItems="center">
            <AccentDot size={7} />
            <Text font="label2" color="fgMuted">{phase === 'review' ? 'Finished' : 'Live with Sol'}</Text>
          </HStack>
        </VStack>
      </HStack>

      {/* Conversation */}
      <VStack gap={3} paddingX={2} paddingTop={2} paddingBottom={4} flexGrow={1}>
        <VStack as="ol" aria-label="The conversation" aria-live="polite" gap={1.5} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {row?.turns.flatMap((t) => [
            t.text ? (
              <HerBubble key={`${t.id}-her`} appear note={t.source === 'typed' ? 'Typed' : undefined}>
                {t.text}
              </HerBubble>
            ) : null,
            <SolBubble key={`${t.id}-sol`} appear delay={t.text ? 0.1 : 0}>
              {t.reply}
            </SolBubble>,
          ])}
          {phase === 'starting' && <PendingBubble side="sol" label="Sol is getting ready" />}
          {phase === 'recording' && <PendingBubble side="her" label="Listening" />}
          {phase === 'transcribing' && <PendingBubble side="her" label="Writing down what you said" />}
          {heard && <HerBubble appear>{heard}</HerBubble>}
          {(phase === 'thinking' || phase === 'finishing') && <PendingBubble side="sol" label="Sol is thinking" />}
        </VStack>

        {phase === 'review' && result && (
          <Review result={result} taps={taps} onTap={(code, b) => setTaps((t) => ({ ...t, [code]: b }))} />
        )}
        <div ref={endRef} />
      </VStack>

      {/* Controls */}
      <div style={{ position: 'sticky', bottom: 0, background: colors.page, padding: '12px 16px 20px', boxShadow: '0 -1px 0 rgba(17,17,17,0.06)' }}>
        {error && (
          <Text font="label2" role="alert" style={{ color: colors.accentText, display: 'block', marginBottom: 8 }}>
            {error}
          </Text>
        )}
        {phase === 'review' ? (
          <VStack gap={1}>
            <Button variant="primary" block onClick={save}>Save check-in</Button>
            <Button variant="tertiary" block onClick={exit}>Don't save</Button>
          </VStack>
        ) : (
          <VStack gap={1.5} alignItems="center">
            {typing && (
              <HStack gap={1} width="100%" alignItems="flex-end">
                <label htmlFor="live-type" className="sr-only">Type your answer</label>
                <textarea
                  id="live-type"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendTyped();
                    }
                  }}
                  rows={2}
                  maxLength={2000}
                  placeholder="Type how your week's been"
                  disabled={busy || phase === 'recording'}
                  style={{
                    flex: 1,
                    fontFamily: fonts.serif,
                    fontSize: 16,
                    padding: '10px 12px',
                    borderRadius: 16,
                    border: '1px solid rgba(17,17,17,0.2)',
                    resize: 'none',
                    background: colors.paper,
                    color: colors.ink,
                  }}
                />
                <IconButton
                  name="arrowUp"
                  accessibilityLabel="Send"
                  variant="primary"
                  onClick={sendTyped}
                  disabled={!draft.trim() || busy || phase === 'recording'}
                />
              </HStack>
            )}
            <TalkButton
              recording={phase === 'recording'}
              disabled={busy || phase === 'checking'}
              level={level}
              onClick={talk}
            />
            <Text font="label2" color="fgMuted" aria-live="polite">{hint[phase]}</Text>
            <HStack gap={1} justifyContent="center">
              <Button variant="tertiary" compact onClick={() => setTyping((v) => !v)} disabled={phase === 'recording'}>
                {typing ? 'Hide keyboard' : 'Type instead'}
              </Button>
              <Button variant="secondary" compact onClick={finish} disabled={!herTurns || busy || phase === 'recording'}>
                Finish
              </Button>
            </HStack>
          </VStack>
        )}
      </div>
    </VStack>
  );
}

/** Big orange button; its bars follow her voice while recording. */
function TalkButton({ recording, disabled, level, onClick }: { recording: boolean; disabled: boolean; level: number; onClick: () => void }) {
  const bars = [0.5, 0.8, 1, 0.75, 0.55];
  return (
    <Pressable
      onClick={onClick}
      disabled={disabled}
      aria-label={recording ? "Stop. I'm done talking" : 'Talk to Sol'}
      aria-pressed={recording}
      borderRadius={1000}
      style={{
        width: 76,
        height: 76,
        borderRadius: 76,
        background: disabled ? 'rgba(255,106,26,0.35)' : colors.accent,
        boxShadow: recording ? `0 0 0 ${6 + Math.min(10, level * 120)}px rgba(255,106,26,0.18)` : 'none',
        transition: 'box-shadow 120ms linear',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 28 }}>
        {bars.map((b, i) => (
          <span
            key={i}
            style={{
              width: 4,
              borderRadius: 2,
              background: colors.ink,
              height: recording ? 6 + Math.min(22, level * 300 * b) : 8 + b * 10,
              transition: 'height 90ms linear',
            }}
          />
        ))}
      </span>
    </Pressable>
  );
}

/** After Finish: what Sol picked up, one by one, then ratings for anything still unrated. */
function Review({
  result,
  taps,
  onTap,
}: {
  result: Adapted;
  taps: Partial<Record<Rated, Bother>>;
  onTap: (code: Rated, b: Bother) => void;
}) {
  const c = result.checkIn;
  const found = (['F1', 'F2', 'F3', 'F4', 'F5', 'F6'] as TopicCode[]).filter((k) => c.topics[k].present === true);

  if (!found.length && !c.D1.areas.length) {
    return (
      <FadeIn>
        <VStack background="bg" borderRadius={600} padding={3} gap={1}>
          <Label dot>What I picked up</Label>
          <Text font="body">Nothing to track from this one, and that's fine. I've kept your words.</Text>
        </VStack>
      </FadeIn>
    );
  }

  return (
    <VStack gap={2}>
      <VStack as="section" aria-label="What I picked up" gap={1}>
        <FadeIn>
          <Label dot>What I picked up</Label>
        </FadeIn>
        {found.map((code, i) => (
          <FadeIn key={code} delay={0.15 + i * 0.18}>
            <VStack background="bg" borderRadius={500} padding={2} gap={0.5}>
              <Text font="headline">{topicLabel[code]}</Text>
              <Serif font="body" color="fgMuted">{`“${c.topics[code].evidence[0]}”`}</Serif>
            </VStack>
          </FadeIn>
        ))}
        {c.D1.areas.length > 0 && (
          <FadeIn delay={0.15 + found.length * 0.18}>
            <VStack background="bg" borderRadius={500} padding={2} gap={0.5}>
              <Text font="headline">Getting in the way of your days</Text>
              <Text font="label2" color="fgMuted">{`Mostly ${c.D1.areas.map((a) => (a === 'social' ? 'plans with friends' : a)).join(' and ')}`}</Text>
            </VStack>
          </FadeIn>
        )}
      </VStack>

      {result.needsRating.length > 0 && (
        <FadeIn delay={0.3 + found.length * 0.18}>
          <VStack as="section" aria-labelledby="live-rate" background="bg" borderRadius={600} padding={3} gap={2}>
            <VStack gap={0.5}>
              <Text as="h2" font="title3" id="live-rate">How much has each bothered you this week?</Text>
              <Text font="label2" color="fgMuted">Optional. Skip any you're not sure about.</Text>
            </VStack>
            {result.needsRating.map((code) => (
              <VStack key={code} gap={1} role="radiogroup" aria-label={ratingLabel(code)}>
                <Text font="label1">{ratingLabel(code)}</Text>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4 }}>
                  {([0, 1, 2, 3, 4] as Bother[]).map((b) => {
                    const on = taps[code] === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onTap(code, b)}
                        style={{
                          fontFamily: fonts.sans,
                          fontSize: 13,
                          lineHeight: 1.2,
                          padding: '8px 2px',
                          borderRadius: 14,
                          border: on ? `1px solid ${colors.ink}` : '1px solid rgba(17,17,17,0.15)',
                          background: on ? colors.ink : colors.paper,
                          color: on ? colors.paper : colors.ink,
                          cursor: 'pointer',
                        }}
                      >
                        {capitalize(botherWords[b])}
                      </button>
                    );
                  })}
                </div>
              </VStack>
            ))}
          </VStack>
        </FadeIn>
      )}
    </VStack>
  );
}
