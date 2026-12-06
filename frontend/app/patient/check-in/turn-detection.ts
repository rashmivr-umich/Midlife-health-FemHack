export const RESPONSE_PAUSE_MS = 1150;
const MIN_SPEECH_MS = 180;
const SPEECH_LEVEL = 0.025;

export function turnDetector() {
  let speechStarted: number | null = null;
  let lastSpeech = 0;
  let heardSpeech = false;
  return {
    sample(level: number, now: number) {
      if (level >= SPEECH_LEVEL) {
        speechStarted ??= now;
        lastSpeech = now;
        if (now - speechStarted >= MIN_SPEECH_MS) heardSpeech = true;
      } else {
        speechStarted = null;
      }
      return heardSpeech && now - lastSpeech >= RESPONSE_PAUSE_MS;
    },
    heardSpeech: () => heardSpeech,
  };
}

export function voiceCommand(text: string) {
  const spoken = text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?]+$/g, "").trim();
  if (/^(?:i(?:'m| am) done|(?:please )?(?:finish|end)(?: (?:my|the|this))? check[ -]?in)[.!?]*$/.test(spoken)) return "finish";
  if (/^(?:confirm and save|confirm (?:my |the |this )?check[ -]?in|save (?:my |the |this )?check[ -]?in)[.!?]*$/.test(spoken)) return "confirm";
  return null;
}
