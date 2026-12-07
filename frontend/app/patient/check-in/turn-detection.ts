export const RESPONSE_PAUSE_MS = 900;
export const BRIEF_RESPONSE_PAUSE_MS = 650;
const MIN_SPEECH_MS = 180;
const SPEECH_LEVEL = 0.025;

export const voiceDetection = {
  pause: Number(process.env.NEXT_PUBLIC_HERCIRCLE_VAD_PAUSE_MS) || RESPONSE_PAUSE_MS,
  briefPause: Number(process.env.NEXT_PUBLIC_HERCIRCLE_VAD_BRIEF_PAUSE_MS) || BRIEF_RESPONSE_PAUSE_MS,
  speechLevel: Number(process.env.NEXT_PUBLIC_HERCIRCLE_VAD_SPEECH_LEVEL) || SPEECH_LEVEL,
};

export function turnDetector(brief = false, pause = brief ? voiceDetection.briefPause : voiceDetection.pause) {
  let speechStarted: number | null = null;
  let lastSpeech = 0;
  let heardSpeech = false;
  return {
    sample(level: number, now: number) {
      if (level >= voiceDetection.speechLevel) {
        speechStarted ??= now;
        lastSpeech = now;
        if (now - speechStarted >= (brief ? 65 : MIN_SPEECH_MS)) heardSpeech = true;
      } else {
        speechStarted = null;
      }
      return heardSpeech && now - lastSpeech >= pause;
    },
    heardSpeech: () => heardSpeech,
    lastSpeech: () => lastSpeech,
  };
}

export function voiceCommand(text: string) {
  const spoken = text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?]+$/g, "").trim();
  if (/^(?:i(?:'m| am) (?:all )?done|all done|done|it(?:'s| is) done|nothing else|that(?:'s| is) (?:it|all)|(?:please )?(?:finish|end)(?: (?:my|the|this))? check[ -]?in)$/.test(spoken)) return "finish";
  if (/^(?:confirm and save|confirm (?:my |the |this )?check[ -]?in|save (?:my |the |this )?check[ -]?in)[.!?]*$/.test(spoken)) return "confirm";
  return null;
}
